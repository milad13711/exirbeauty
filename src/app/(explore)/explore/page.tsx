import { redirect } from "next/navigation";

// The old prototype directory (sample data) is replaced by the live map.
export default function Explore() {
  redirect("/finder");
}
