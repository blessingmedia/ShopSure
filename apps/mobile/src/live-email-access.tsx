import React, { useRef, useState } from "react";
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { AuthLink, PasswordField } from "./auth-ui";
import { submitEmailAccess } from "./live-api";
import { Button, Field, Heading, Label, Notice, Row } from "./ui";

export type SignupLocation = { country: string; cities: string[] };

function countryName(country: string) {
  return typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], { type: "region" }).of(country) ?? country
    : country;
}

export function LiveEmailAccess({ mode, initialEmail, onDone, onBack, detailedSignup = false, location }: {
  mode: "signup" | "recovery";
  initialEmail: string;
  onDone: (email: string) => void;
  onBack: () => void;
  detailedSignup?: boolean;
  location?: SignupLocation;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [name, setName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [dialCountry, setDialCountry] = useState<CountryCode>(() =>
    getCountries().find((country) => country === location?.country) ?? "ZW");
  const [choosingCode, setChoosingCode] = useState(false);
  const [dialSearch, setDialSearch] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  const signup = mode === "signup";
  const detailed = signup && detailedSignup;
  const parsedPhone = location && /^[0-9 ()-]+$/.test(phone) ? parsePhoneNumberFromString(phone, dialCountry) : undefined;
  const completeContact = !detailed || Boolean(firstName.trim() && surname.trim() && address.trim() &&
    (location ? location.cities.includes(city) && parsedPhone?.isPossible() :
      /^[+0-9 ()-]+$/.test(phone) && /^\d{7,15}$/.test(phone.replace(/\D/g, ""))));
  const dialQuery = dialSearch.trim().toLowerCase();
  const matchedCountries = choosingCode ? getCountries().filter((country) =>
    dialQuery ? `${countryName(country)} ${country} +${getCountryCallingCode(country)}`.toLowerCase().includes(dialQuery)
      : ["ZW", "ZA", "BW", "ZM", "GB", "US", "AE", "IN"].includes(country)).slice(0, 12) : [];
  function changeEmail() {
    setSent(false);
    setCode("");
    setPassword("");
    setVisible(false);
    setError("");
  }
  async function submit(confirm: boolean) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError("");
    try {
      await submitEmailAccess(signup ? "email-signup" : "email-recovery", confirm ? "confirm" : "request", {
        email: email.trim(),
        ...(confirm && {
          code, password,
          ...(signup && (detailed
            ? { details: { first_name: firstName.trim(), surname: surname.trim(), residential_address: address.trim(), phone: parsedPhone?.number ?? phone.trim(),
              ...(location && { city, country: location.country }) } }
            : { name: name.trim() })),
        }),
      });
      if (confirm) onDone(email.trim());
      else {
        setCode("");
        setSent(true);
      }
    } catch (error) {
      const status = error instanceof ApiFailure ? error.status : undefined;
      setError(error instanceof ApiFailure && error.code === "signup_location_changed" ? "The pilot location list changed. Return to sign in and open signup again." :
        status === 429 ? "Too many attempts. Wait a minute and try again." :
        status === 403 && confirm ? "Check the code or request another one." :
        status === 400 ? "Check your email address and account details." :
        "This step could not be confirmed. Try again.");
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  return <>
    <Heading>{sent ? "Check your email" : signup ? "Create your ShopSure account" : "Reset your password"}</Heading>
    {!sent && <>
      <Field label="Email" placeholder={signup ? "you@gmail.com" : undefined} value={email} onChangeText={setEmail} keyboardType="email-address"
        autoComplete="email" autoCapitalize="none" editable={!busy} />
      {detailed && <>
        <Field label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" maxLength={48} editable={!busy} />
        <Field label="Surname" value={surname} onChangeText={setSurname} autoComplete="family-name" maxLength={48} editable={!busy} />
        <Field label="Residential address" value={address} onChangeText={setAddress} autoComplete="street-address" maxLength={240} multiline editable={!busy} />
        {location && <>
          <Label strong>Country</Label>
          <Label>{countryName(location.country)}</Label>
          <Label strong>City</Label>
          <Row>{location.cities.map((item) => <Button key={item} title={item} variant={city === item ? "primary" : "secondary"}
            disabled={busy} accessibilityLabel={`${item}${city === item ? ", selected" : ""}`} onPress={() => setCity(item)} />)}</Row>
          <Button title={`${countryName(dialCountry)} +${getCountryCallingCode(dialCountry)}`} variant="outline"
            accessibilityLabel="Choose phone country code" disabled={busy} onPress={() => setChoosingCode((open) => !open)} />
          {choosingCode && <>
            <Field label="Search phone country or calling code" value={dialSearch} onChangeText={setDialSearch} editable={!busy} />
            {!matchedCountries.length && <Label>No matching country codes</Label>}
            <Row>{matchedCountries.map((country) => <Button key={country}
              title={`${countryName(country)} +${getCountryCallingCode(country)}`} variant="secondary" disabled={busy}
              onPress={() => { setDialCountry(country); setDialSearch(""); setChoosingCode(false); }} />)}</Row>
          </>}
        </>}
        <Field label={location ? "Local phone number" : "Phone number"} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={30} editable={!busy} />
      </>}
    </>}
    {sent && <>
      <Label>If {email.trim()} can receive a code, it will arrive shortly.</Label>
      <Label meta>Enter the latest code within 10 minutes.</Label>
      <Field label="Six-digit code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad"
        autoComplete="one-time-code" editable={!busy} />
      {signup && !detailed && <Field label="Name" value={name} onChangeText={setName} autoComplete="name" maxLength={80} editable={!busy} />}
      <PasswordField visible={visible} onToggle={() => setVisible(!visible)} value={password}
        onChangeText={setPassword} autoComplete="new-password" placeholder="Choose a password" editable={!busy} />
      <Label meta>Use 12 to 128 characters.</Label>
    </>}
    {!!error && <Notice message={error} />}
    <Button title={busy ? "Please wait…" : sent ? signup ? "Verify and create account" : "Save new password" : "Send email code"}
      disabled={busy || !email.trim() || !completeContact || (sent && (!/^\d{6}$/.test(code) || password.length < 12 || password.length > 128 || (signup && !detailed && !name.trim())))}
      onPress={() => void submit(sent)} />
    {sent && <>
      <AuthLink title="Send another code" disabled={busy} onPress={() => void submit(false)} />
      <AuthLink title="Change email" disabled={busy} onPress={changeEmail} />
    </>}
    <AuthLink title="Back to sign in" disabled={busy} onPress={onBack} />
  </>;
}
