import { createContext, useContext, useState, type ReactNode } from "react";

import type { ProjectStatus } from "../../types/api";

export interface ActiveProjectMeta {
  id: string;
  title: string;
  status: ProjectStatus;
  stageLabel: string;
  progressPct: number;
}

interface ActiveProjectContextValue {
  activeProject: ActiveProjectMeta | null;
  setActiveProject: (meta: ActiveProjectMeta | null) => void;
}

const ActiveProjectContext = createContext<ActiveProjectContextValue | null>(null);

export function ActiveProjectProvider({ children }: { children: ReactNode }) {
  const [activeProject, setActiveProject] = useState<ActiveProjectMeta | null>(null);
  return (
    <ActiveProjectContext.Provider value={{ activeProject, setActiveProject }}>
      {children}
    </ActiveProjectContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useActiveProject(): ActiveProjectContextValue {
  const ctx = useContext(ActiveProjectContext);
  if (!ctx) {
    throw new Error("useActiveProject must be used within ActiveProjectProvider");
  }
  return ctx;
}
