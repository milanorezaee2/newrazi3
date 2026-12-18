import { redirect } from "next/navigation";

export default function RootPage(): never {
  // The middleware normally maps `/` onto the portfolio; this is the safe
  // server-side fallback for the same address, without a language prefix.
  redirect("/portfolio");
}
