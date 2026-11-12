// Isolated customer mock. Nothing here authenticates a real account.
export const registerCustomer = (input) => ({
  id: "customer-demo",
  role: "customer",
  name: String(input.name || "ShopSure Shopper")
    .trim()
    .slice(0, 80),
});
export function validateContact(value) {
  return (
    /^\S+@\S+\.\S+$/.test(value.trim()) ||
    /^\+?[\d\s-]{9,15}$/.test(value.trim())
  );
}
export function validateCustomerForm(
  { email, password, name },
  mode = "login",
) {
  if (!validateContact(email))
    throw Error("Enter a valid email address or phone number.");
  if (mode === "signup" && !name.trim()) throw Error("Please enter your name.");
  if (mode !== "reset" && password.length < 6)
    throw Error("Please enter a password with at least 6 characters.");
  return true;
}
export function requestDemoRecovery(contact) {
  if (!validateContact(contact))
    throw Error("Enter a valid email address or phone number.");
  return "Demo recovery request acknowledged. No email or SMS was sent. Real account recovery requires the ShopSure identity service.";
}
