import { redirect } from "next/navigation";

// The old staff mini-app only ever showed sample data. Staff now sign in to the salon panel like everyone else.
export default function MyLayout() {
  redirect("/login");
}
