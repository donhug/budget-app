import style from "./AccountHistory.module.css";
import { getAccountOperationsByMonth } from "../../services/savings";
import { formatMonth } from "../../utils/dates";
import { formatBalance } from "../../utils/format";

function AccountHistory({ account }) {
  const operationsByMonth = getAccountOperationsByMonth(account);
  const movements = account.movements ?? [];
  const isCash = account.kind === "cash";

  return (
    <div className={style.history}>
      <section className={style.section}>
        <h3 className={style.sectionTitle}>
          {isCash ? "Retraits et dépôts" : "Versements et retraits"}
        </h3>

        {Object.entries(operationsByMonth).length === 0 && (
          <p className={style.empty}>
            {isCash
              ? "Aucun versement pour le moment"
              : "Aucun mouvement pour le moment"}
          </p>
        )}

        {Object.entries(operationsByMonth)
          .reverse()
          .map(([monthKey, operations]) => (
            <div key={monthKey} className={style.month}>
              <h4 className={style.monthTitle}>{formatMonth(monthKey)}</h4>

              {operations.map((operation) => {
                // Du point de vue du compte : l'opération du budget est inversée
                const accountValue = -operation.value;
                return (
                  <div key={operation.id} className={style.row}>
                    <p className={style.label}>{operation.label}</p>
                    <p
                      className={`${style.amount} ${
                        accountValue < 0 ? style.negative : style.positive
                      }`}
                    >
                      {accountValue > 0 ? "+" : ""}
                      {formatBalance(accountValue)}
                    </p>
                  </div>
                );
              })}
            </div>
          ))}
      </section>

      {isCash && (
        <section className={style.section}>
          <h3 className={style.sectionTitle}>Mouvements en espèces</h3>
          {movements.length === 0 ? (
            <p className={style.empty}>
              Aucune dépense ni entrée pour le moment
            </p>
          ) : (
            <div className={style.month}>
              {movements.toReversed().map((movement) => {
                const date = movement.date.split("-").reverse().join("/");
                return (
                  <div key={movement.id} className={style.row}>
                    <p className={style.date}>{date}</p>
                    <p className={style.label}>{movement.label}</p>
                    <p
                      className={`${style.amount} ${
                        movement.value < 0 ? style.negative : style.positive
                      }`}
                    >
                      {movement.value > 0 ? "+" : ""}
                      {formatBalance(movement.value)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default AccountHistory;
