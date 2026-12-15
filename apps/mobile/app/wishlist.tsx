import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import { Browse } from "../src/catalog";
import { LiveWishlist } from "../src/live-screens";
export default function Page() { return apiOrigin ? <LiveProtected title="Wishlist" reason="Sign in to save your favourite styles."><LiveWishlist /></LiveProtected> : <Browse mode="wishlist" />; }
