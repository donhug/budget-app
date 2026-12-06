import style from "./OperationList.module.css";
import { formatBalance } from "../../utils/format";
import { FaTrashCan } from "react-icons/fa6";
function OperationList({ title, operations, total, onDelete }) {
  return (
    <div className={style.list}>
      <h2 className={style.title}>{title}</h2>
      {operations.map((op) => {
        const isSaving = op.accountId !== undefined;
        const itemClass = isSaving
          ? style.itemSaving
          : op.type === "expense"
            ? style.itemExpense
            : style.itemIncome;
        const amountClass = isSaving
          ? style.saving
          : op.type === "expense"
            ? style.expense
            : style.income;
        return (
          <div key={op.id} className={`${style.item} ${itemClass}`}>
            <div className={style.mainRow}>
              <p className={style.label}>{op.label}</p>
              <p className={`${style.amount} ${amountClass}`}>
                {op.type === "income" ? "+" : ""}
                {formatBalance(op.value)}
              </p>
            </div>
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(op)}
                className={style.deleteBtn}
                aria-label="Supprimer l'opération"
              >
                <FaTrashCan />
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
