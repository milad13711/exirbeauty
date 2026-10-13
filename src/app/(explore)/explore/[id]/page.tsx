import { redirect } from "next/navigation";

// The old prototype profiles (sample data) are replaced by the live map.
export default function ExploreProfile() {
  redirect("/finder");
}
