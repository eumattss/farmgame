import { useState } from "react";
import type { ActiveMicroTask } from "../features/progression/task_system";
import { TasksChecklistIcon } from "./BuildShopIcons";

interface MicroTasksWidgetProps {
  readonly tasks: readonly ActiveMicroTask[];
  readonly on_claim: (task_id: string) => void;
  readonly on_skip?: (task_id: string) => void;
}

/**
 * Prancheta de Missões (Atos 1–3 guiados até a independência + Contratos Infinitos no Ato 4).
 */
export function MicroTasksWidget({
  tasks,
  on_claim,
  on_skip,
}: MicroTasksWidgetProps) {
  const [open, set_open] = useState<boolean>(() =>
    tasks.some((t) => t.def.is_guide)
  );

  if (tasks.length === 0) return null;
  const ready_count = tasks.filter((t) => t.completed).length;

  return (
    <aside className="tasks-dock" aria-label="Tarefas">
      <button
        type="button"
        className={`tasks-toggle-icon ${open ? "is-open" : ""} ${
          ready_count > 0 ? "has-ready" : ""
        }`}
        onClick={() => set_open((v) => !v)}
        title={open ? "Recolher tarefas" : "Abrir tarefas"}
        aria-label="Tarefas"
        aria-expanded={open}
      >
        <TasksChecklistIcon size={21} />
        {ready_count > 0 && (
          <span className="tasks-icon-badge" aria-label="Pronto para resgatar">
            {ready_count}
          </span>
        )}
      </button>

      {open && (
        <div className="tasks-cards-stack">
          {tasks.map((task) => {
            const pct = Math.min(
              100,
              Math.round((task.progress / Math.max(1, task.def.target)) * 100)
            );
            const badge_text =
              task.def.step_index && task.def.step_total
                ? `${task.def.act_label} · ${task.def.step_index}/${task.def.step_total}`
                : task.def.act_label;
            return (
              <div
                key={task.def.id}
                className={`task-card ${task.completed ? "is-ready" : ""} ${
                  task.def.is_contract ? "is-contract" : ""
                }`}
              >
                <div className="task-kicker-row">
                  <span className="task-act-badge">{badge_text}</span>
                  {task.def.is_contract && !task.completed && on_skip && (
                    <button
                      type="button"
                      className="task-skip-btn"
                      onClick={() => on_skip(task.def.id)}
                      title="Trocar contrato"
                    >
                      Trocar ↻
                    </button>
                  )}
                </div>
                <div className="task-row-main">
                  <span className="task-title">{task.def.title}</span>
                  <span className="task-count">
                    {task.progress}/{task.def.target}
                  </span>
                </div>
                {task.def.hint && !task.completed && (
                  <p className="task-hint">{task.def.hint}</p>
                )}
                {task.def.unlock_preview && (
                  <p className="task-unlock-preview">★ {task.def.unlock_preview}</p>
                )}
                {task.completed ? (
                  <button
                    type="button"
                    className="task-claim-btn"
                    onClick={() => on_claim(task.def.id)}
                  >
                    Resgatar · +$ {task.def.reward_money} · +{task.def.reward_xp} XP
                  </button>
                ) : (
                  <div className="task-row-sub">
                    <div className="task-bar">
                      <div
                        className="task-bar-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="task-reward">
                      +$ {task.def.reward_money}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
