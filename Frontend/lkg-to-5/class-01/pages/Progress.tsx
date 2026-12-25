import { Progress } from "../../../src/features/Study";
import { config } from "../class.config";

export default function ProgressPage() {
  return <Progress w={config.world} page="progress" />;
}
