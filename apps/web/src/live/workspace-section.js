const legacyOverview = {
  operator: "operations",
  control: "control",
};

export function readWorkspaceSection(pathname, workspace) {
  const section = pathname.replace(/^\/|\/$/g, "");
  return section === legacyOverview[workspace] ? "" : section;
}
