import type { ComponentType } from "react";
import type { ClassConfig } from "../../curriculum/config";
import { routes as lkg } from "../../../lkg-to-5/lkg/routes";
import { routes as ukg } from "../../../lkg-to-5/ukg/routes";
import { routes as class1 } from "../../../lkg-to-5/class-01/routes";
import { routes as class2 } from "../../../lkg-to-5/class-02/routes";
import { routes as class3 } from "../../../lkg-to-5/class-03/routes";
import { routes as class4 } from "../../../lkg-to-5/class-04/routes";
import { routes as class5 } from "../../../lkg-to-5/class-05/routes";

type ClassRoutes = {
  config: ClassConfig;
  pages: Record<string, ComponentType>;
};
export const studentRoutes: ClassRoutes[] = [
  lkg,
  ukg,
  class1,
  class2,
  class3,
  class4,
  class5,
];
