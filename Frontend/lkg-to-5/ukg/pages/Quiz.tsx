import { Assessment } from "../../../src/features/Assessment";
import { config } from "../class.config";

export default function QuizPage() {
  return <Assessment w={config.world} />;
}
