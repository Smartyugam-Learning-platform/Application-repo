import { Lesson } from "../../../src/features/Learning";
import { config } from "../class.config";

export default function LessonPage() {
  return <Lesson w={config.world} />;
}
