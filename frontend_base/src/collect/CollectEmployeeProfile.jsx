import React, { useState } from "react";
import { UserRound, Camera } from "lucide-react";
import { useCollect } from "./CollectContext";
import { Button, Fields, TaskActions } from "./CollectUI";
import { readImageFiles } from "../studio/persistence";
export function EmployeeAvatar({ employee }) {
  const initials = employee.fullName
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
  return employee.avatarUrl ? (
    <img src={employee.avatarUrl} alt="" />
  ) : initials ? (
    <span className="cl-employee-initials">{initials}</span>
  ) : (
    <UserRound size={26} aria-hidden="true" />
  );
}
async function profilePhoto(file) {
  const [src] = await readImageFiles([file]);
  const image = new Image();
  image.src = src;
  await image.decode();
  const size = Math.min(image.naturalWidth, image.naturalHeight),
    canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  canvas
    .getContext("2d")
    .drawImage(
      image,
      (image.naturalWidth - size) / 2,
      (image.naturalHeight - size) / 2,
      size,
      size,
      0,
      0,
      256,
      256,
    );
  return canvas.toDataURL("image/webp", 0.85);
}
export default function CollectEmployeeProfile() {
  const { user, name, act, busy, fieldErrors, clearField, nav, message } =
    useCollect();
  const [form, setForm] = useState({
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
    }),
    [photoError, setPhotoError] = useState(""),
    [reading, setReading] = useState(false);
  const change = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    clearField(field);
  };
  const save = async (e) => {
    e.preventDefault();
    if (await act("saveCollectEmployeeProfile", form)) {
      message("Your profile is updated.");
      nav({ tab: "Profile" });
    }
  };
  return (
    <>
      <form
        id="collect-employee-form"
        onSubmit={save}
        noValidate
        className="cl-employee-form"
      >
        <div className="cl-employee-photo">
          <span className="cl-avatar cl-avatar-large">
            <EmployeeAvatar employee={form} />
          </span>
          <label className="cl-photo-picker">
            <Camera size={18} />
            Change photo
            <input
              type="file"
              aria-label="Profile photo"
              accept="image/jpeg,image/png,image/webp"
              disabled={reading || busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setReading(true);
                setPhotoError("");
                try {
                  change("avatarUrl", await profilePhoto(file));
                } catch (err) {
                  setPhotoError(err.message);
                } finally {
                  setReading(false);
                  e.target.value = "";
                }
              }}
            />
          </label>
          {form.avatarUrl && (
            <button
              type="button"
              className="cl-text-button"
              onClick={() => change("avatarUrl", "")}
            >
              Remove photo
            </button>
          )}
        </div>
        {photoError && (
          <p role="alert" className="cl-field-error">
            {photoError}
          </p>
        )}
        {[
          ["fullName", "Full name", "text", "name"],
          ["phone", "Phone number", "tel", "tel"],
          ["email", "Email address", "email", "email"],
        ].map(([field, label, type, complete]) => (
          <React.Fragment key={field}>
            <label className="cl-label">
              <span className="cl-field-heading">
                {label}
                {field !== "fullName" && (
                  <span className="cl-optional">Optional</span>
                )}
              </span>
              <input
                type={type}
                autoComplete={complete}
                maxLength={
                  field === "fullName" ? 80 : field === "email" ? 120 : 30
                }
                data-collect-field={field}
                aria-invalid={!!fieldErrors[field]}
                aria-describedby={
                  fieldErrors[field] ? `employee-${field}-error` : undefined
                }
                value={form[field]}
                onChange={(e) => change(field, e.target.value)}
              />
            </label>
            {fieldErrors[field] && (
              <span id={`employee-${field}-error`} className="cl-field-error">
                {fieldErrors[field]}
              </span>
            )}
          </React.Fragment>
        ))}
      </form>
      <section className="cl-employee-assignment">
        <h2>Your assignment</h2>
        <Fields
          rows={[
            ["Employee ID", user.staffReference],
            ["Role", "Collection Centre operator"],
            ["Centre", name],
          ]}
        />
        <p>Your supervisor manages your role and centre assignment.</p>
      </section>
      <TaskActions>
        <Button
          type="submit"
          form="collect-employee-form"
          disabled={busy || reading}
        >
          {reading ? "Preparing photo..." : "Save profile"}
        </Button>
        <button
          className="cl-text-button"
          disabled={busy}
          onClick={() => nav({ tab: "Profile" })}
        >
          Cancel
        </button>
      </TaskActions>
    </>
  );
}
