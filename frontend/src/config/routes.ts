export const routes = {
  home: "/",
  teacherCabinet: "/teacher",
  studentCabinet: "/student",
  parentCabinet: "/parent",
  // Ссылки-приглашения: секрет во фрагменте #token=… (docs/api/students.md).
  invite: "/invite",
  parentInvite: "/parent-invite",
  offer: "/offer",
  privacy: "/privacy",
} as const;

export const teacherRoutes = {
  overview: "/teacher",
  settings: "/teacher/settings",
  tests: "/teacher/tasks/tests",
  works: "/teacher/tasks/works",
  schedule: "/teacher/schedule",
  students: "/teacher/students",
  groups: "/teacher/groups",
  tasksCreate: "/teacher/tasks",
  tasksBank: "/teacher/tasks/bank",
  tasksMine: "/teacher/tasks/mine",
  review: "/teacher/review",
  finance: "/teacher/finance",
} as const;

export const studentRoutes = {
  home: "/student",
  tasks: "/student/tasks",
  materials: "/student/materials",
  trainer: "/student/trainer",
  exam: "/student/exam",
  progress: "/student/progress",
} as const;
