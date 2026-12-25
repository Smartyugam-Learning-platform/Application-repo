import { Tutor } from "../../../src/features/Learning";
import { config } from "../class.config";

export default function VoiceLearningPage() {
  return <Tutor w={config.world} voiceMode />;
}
