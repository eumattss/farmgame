import { useState } from "react";
import type { ActiveMicroTask } from "../features/progression/task_system";
import { TasksChecklistIcon } from "./BuildShopIcons";

interface MicroTasksWidgetProps {
  readonly tasks: readonly ActiveMicroTask[];
  readonly on_claim: (task_id: string) => void;
}

/**
 * Tarefas limpas: inicia aberto durante o guia inicial (1 passo com dica curta)
 * para orientar novos jogadores; pode ser recolhido/expandido no ícone a qualquer momento.
 */
export function MicroTasksWidget({ tasks, on_claim }: MicroTasksWidgetProps) {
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
            return (
              <div
                key={task.def.id}
                className={`task-card ${task.completed ? "is-ready" : ""}`}
              >
                <div className="task-row-main">
                  <span className="task-title">{task.def.title}</span>
                  <span className="task-count">
                    {task.progress}/{task.def.target}
                  </span>
                </div>
                {task.def.hint && !task.completed && (
                  <p className="task-hint">{task.def.hint}</p>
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
                      $ {task.def.reward_money}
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
