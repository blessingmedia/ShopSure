import React from "react";
import {
  ScanLine,
  CloudDownload,
  CircleHelp,
  Bell,
  Route,
  Headset,
  TriangleAlert,
  Settings,
  ChevronRight,
  LogOut,
  MapPin,
  Users,
  IdCard,
  Package,
} from "lucide-react";
import { Card, Tile, Button, Avatar } from "./CourierUI";
export default function CourierProfile({
  profile: p,
  organization,
  duty,
  onDuty,
  onSetting,
  onLogout,
}) {
  const groups = [
    {
      title: "SmartHandoff",
      subtitle: "Tools to help you deliver with confidence.",
      icon: Package,
      rows: [
        [ScanLine, "Scanner settings", "Configure your camera and scanner"],
        [CloudDownload, "Offline sync", "Manage local data and sync status"],
        [CircleHelp, "Verification help", "Learn how to complete handoffs"],
      ],
    },
    {
      title: "Work settings",
      subtitle: "Manage your app preferences and support.",
      icon: Settings,
      rows: [
        [Bell, "Notifications", "Receive updates about your tasks"],
        [Route, "Route preferences", "Your assigned routes and regions"],
        [Headset, "Support", "Get help from the ShopSure team"],
        [TriangleAlert, "Report an issue", "Tell us about a problem"],
      ],
    },
  ];
  return (
    <>
      <Card>
        <div className="c-profile-identity">
          <Avatar profile={p} large />
          <div>
            <h2>{p.name}</h2>
            <p>ShopSure Courier</p>
            <span className="c-invitation">Invitation-only access</span>
          </div>
        </div>
        <button className="c-duty" onClick={onDuty} aria-pressed={duty}>
          <i />
          {duty ? "On duty" : "Off duty"} <ChevronRight size={17} />
        </button>
        <div className="c-profile-facts">
          <div>
            <MapPin />
            <small>Assigned corridor</small>
            <strong>{p.assignedCorridors[0]}</strong>
          </div>
          <div>
            <Users />
            <small>Team</small>
            <strong>{organization.organizationName}</strong>
          </div>
          <div>
            <IdCard />
            <small>Staff ID</small>
            <strong>{p.staffReference}</strong>
          </div>
        </div>
      </Card>
      {groups.map((g) => (
        <Card key={g.title}>
          <div className="c-row">
            <g.icon size={29} color="#006B3E" />
            <div>
              <h2>{g.title}</h2>
              <p>{g.subtitle}</p>
            </div>
          </div>
          <div className="c-settings-list">
            {g.rows.map(([Icon, title, description]) => (
              <button key={title} onClick={() => onSetting(title)}>
                <Tile icon={Icon} />
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
                <ChevronRight size={19} />
              </button>
            ))}
          </div>
        </Card>
      ))}
      <Button secondary onClick={onLogout}>
        <LogOut size={20} /> Sign out
      </Button>
      <p className="c-caption">
        Only invited delivery staff can access marketplace assignments.
      </p>
    </>
  );
}
