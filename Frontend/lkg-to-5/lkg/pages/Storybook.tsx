import { Reader } from "../../../src/features/Learning";
import { config } from "../class.config";

export default function StorybookPage() {
  return <Reader w={config.world} />;
}
