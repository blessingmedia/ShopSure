import React from "react";
const artwork = {
  Women: (
    <>
      <path d="M12 4c0 3-2 5-4 6l4 6-5 12h18l-5-12 4-6c-2-1-4-3-4-6" />
      <path d="M12 4c1 2 7 2 8 0M12 16h8M13 18l-2 8m8-8 2 8" />
    </>
  ),
  Men: (
    <>
      <path d="M11 4 6 7 4 28h24L26 7l-5-3-5 4-5-4Z" />
      <path d="m11 4-2 8 6 5-3 4 4 7 4-7-3-4 6-5-2-8M13 6l3 2 3-2m-5 3 2 3 2-3m-2 3-1 7 1 2 1-2-1-7M8 19l-1 6m17-6 1 6" />
    </>
  ),
  Jewelry: (
    <>
      <path d="M7 5c-2 9 0 18 9 22 9-4 11-13 9-22M10 5c-1 7 0 13 6 17 6-4 7-10 6-17" />
      <path d="m16 21 4 4-4 5-4-5 4-4Z" />
    </>
  ),
  Bags: (
    <>
      <path d="M6 12h20l2 16H4l2-16Z" />
      <path d="M11 13V9a5 5 0 0 1 10 0v4M6 17c6 4 14 4 20 0M14 18h4v4h-4z" />
    </>
  ),
  Shoes: (
    <>
      <path d="M4 18c5 0 6-6 10-10l5 4-1 4 5 3 5 1v6H4v-8Z" />
      <path d="m13 12 4 2m-6 1 4 2m-6 1 4 2M4 23h24" />
    </>
  ),
  Accessories: (
    <>
      <path d="m3 13 2 11h9l1-10H3Zm14 1 1 10h9l2-11H17ZM3 13 2 9m27 4 1-4M15 15h2" />
      <path d="m6 16 2 5m13-5 2 5" />
    </>
  ),
};
export default function FashionIcon({ category, size = 28, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-fashion-icon={category}
      {...props}
    >
      {artwork[category] || artwork.Accessories}
    </svg>
  );
}
