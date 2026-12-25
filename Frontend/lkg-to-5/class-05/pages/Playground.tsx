import { Visual } from "../../../src/features/Learning";
import { config } from "../class.config";

export default function PlaygroundPage() {
  return <Visual w={config.world} />;
}
