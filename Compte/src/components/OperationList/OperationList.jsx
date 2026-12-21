import style from "./OperationList.module.css";
import { formatBalance } from "../../utils/format";
import {
  LuArrowDownLeft,
  LuArrowUpRight,
  LuPiggyBank,
  LuTrash2,
} from "react-icons/lu";
function OperationList({ title, operations, total, onDelete }) {
  return (
    <div className={style.list}>
      <h2 className={style.title}>{title}</h2>
      {operations.map((op) => {
        const isSaving = op.accountId !== undefined;
        const amountClass = isSaving
          ? style.saving
          : op.type === "expense"
            ? style.expense
            : style.income;
        const TypeIcon = isSaving
          ? LuPiggyBank
          : op.type === "expense"
            ? LuArrowUpRight
            : LuArrowDownLeft;
        return (
          <div key={op.id} className={style.item}>
            <span className={`${style.typeIcon} ${amountClass}`}>
              <TypeIcon aria-hidden="true" />
            </span>
            <p className={style.label}>{op.label}</p>
            <p className={`${style.amount} ${amountClass}`}>
              {op.type === "income" ? "+" : ""}
              {formatBalance(op.value)}
            </p>
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(op)}
                className={style.deleteBtn}
                aria-label={`Supprimer l'opération ${op.label}`}
              >
                <LuTrash2 />
              </button>
            )}
          </div>
        );
      })}
      <h3 className={style.total}>Total : {formatBalance(total)}</h3>
    </div>
  );
}
export default OperationList;
