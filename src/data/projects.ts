export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  url: string;
  github: string;
  tags: string[];
}

export interface ProjectsContent {
  projects: ProjectItem[];
}
