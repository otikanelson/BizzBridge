// The shared "Try as a customer" account. Used by the setup script, the seed script
// and (lazily) by the demo-login endpoint.
import crypto from "crypto";
import User from "../models/user.js";

export const demoCustomerEmail = () =>
  (
    process.env.DEMO_CUSTOMER_EMAIL || "demo.customer@bizzbridge.local"
  ).toLowerCase();

const USERNAME = "demo_customer";

async function createDemoCustomer(email, username = USERNAME) {
  try {
    const user = await User.create({
      email,
      username,
      // Random, never printed or stored anywhere else: the account can only be opened via demo-login.
      password: crypto.randomBytes(32).toString("hex"),
      role: "customer",
      fullName: "Demo Customer",
      isDemo: true,
      emailVerifiedAt: new Date(),
      customerLocation: { city: "Lagos", state: "Lagos", lga: "Ikeja" },
    });
    return { user, created: true };
  } catch (err) {
    if (err?.code !== 11000) throw err;
    // Two visitors pressed the button at the same moment: use the account the other one made.
    const user = await User.findOne({ email, isDemo: true });
    if (user) return { user, created: false };
    // The username belongs to an account that isn't the demo one. Leave it alone and pick another.
    if (username === USERNAME && (await User.exists({ username }))) {
      return createDemoCustomer(email, `${USERNAME}_${crypto.randomBytes(4).toString("hex")}`);
    }
    throw err;
  }
}

/** Creates the demo customer if it doesn't exist; repairs its flags if it does. Touches no other account. */
export async function ensureDemoCustomer() {
  const email = demoCustomerEmail();
  let user = await User.findOne({ email });

  if (!user) {
    // DEMO_CUSTOMER_EMAIL was changed since the account was made: move the account to the new address.
    user = await User.findOne({ username: USERNAME, isDemo: true, role: "customer" });
    if (user) {
      user.email = email;
      await user.save();
      return { user, created: false };
    }
    return createDemoCustomer(email);
  }

  if (user.role !== "customer") {
    throw new Error(
      `${email} exists but is a ${user.role} account; choose another DEMO_CUSTOMER_EMAIL`,
    );
  }
  let changed = false;
  if (!user.isDemo) {
    user.isDemo = true;
    changed = true;
  }
  if (!user.emailVerifiedAt) {
    user.emailVerifiedAt = new Date();
    changed = true;
  }
  if (changed) await user.save();
  return { user, created: false };
}
