import { TodayDashboard } from "@/components/today-dashboard";
import { initialTasks } from "@/lib/mock-data";

export default function Home() {
  return <TodayDashboard initialTasks={initialTasks} />;
}
