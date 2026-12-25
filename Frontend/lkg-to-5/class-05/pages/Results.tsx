import { Results } from "../../../src/features/Assessment";
import { config } from "../class.config";

export default function ResultsPage() {
  return <Results w={config.world} />;
}
