import style from "./RuleList.module.css";
import { formatMonth } from "../../utils/dates";
import { formatBalance } from "../../utils/format";
import {
  LuArrowDownLeft,
  LuArrowUpRight,
  LuCalendarRange,
  LuPencil,
  LuTrash2,
} from "react-icons/lu";

function RuleList({ title, rules, onEdit, onDelete }) {
  return (
    <div className={style.list}>
      {title && <h4 className={style.title}>{title}</h4>}

      {rules.length === 0 ? (
        <p className={style.noRule}>Aucune règle</p>
      ) : (
        rules.map((rule) => {
          const isExpense = rule.type === "expense";
          const amountClass = isExpense ? style.expense : style.income;
          const TypeIcon = isExpense ? LuArrowUpRight : LuArrowDownLeft;
          return (
            <div key={rule.id} className={style.item}>
              <span className={`${style.typeIcon} ${amountClass}`}>
                <TypeIcon aria-hidden="true" />
              </span>
              <div className={style.body}>
                <p className={style.label}>{rule.label}</p>
                <p className={style.dates}>
                  <LuCalendarRange aria-hidden="true" />
                  {formatMonth(rule.start)} →{" "}
                  {rule.end !== null ? formatMonth(rule.end) : "sans fin"}
                </p>
              </div>
              <p className={`${style.amount} ${amountClass}`}>
                {rule.type === "income" ? "+" : ""}
                {formatBalance(rule.value)}
              </p>
              {onEdit && (
                <div className={style.actions}>
                  <button
                    type="button"
                    onClick={() => onEdit(rule)}
                    className={style.iconBtn}
                    aria-label={`Modifier la règle ${rule.label}`}
                    title="Modifier"
                  >
                    <LuPencil />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(rule)}
                    className={`${style.iconBtn} ${style.deleteBtn}`}
                    aria-label={`Supprimer la règle ${rule.label}`}
                    title="Supprimer"
                  >
                    <LuTrash2 />
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

export default RuleList;
