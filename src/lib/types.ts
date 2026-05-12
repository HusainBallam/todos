export type Priority = 0 | 1 | 2 | 3;

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  streak_count: number;
  longest_streak: number;
  last_completion_date: string | null;
};

export type Todo = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  deadline: string | null;
  priority: Priority;
  position: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type TodoCheck = {
  todo_id: string;
  user_id: string;
  checked_at: string;
};

export type TodoWithChecks = Todo & {
  checks: { user_id: string; checked_at: string; profile: Pick<Profile, "id" | "display_name"> | null }[];
  owner: Pick<Profile, "id" | "display_name"> | null;
};

export type Badge = {
  id: string;
  user_id: string;
  kind: "spark_3" | "blaze_7" | "inferno_30" | string;
  earned_at: string;
};
