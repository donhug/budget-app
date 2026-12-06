import style from "./AccountHistory.module.css";
import { getAccountOperationsByMonth } from "../../services/savings";
import { formatMonth } from "../../utils/dates";
import { formatBalance } from "../../utils/format";
function AccountHistory({ account }) {
  const operationsByMonth = getAccountOperationsByMonth(account);
  const movements = account.movements ?? [];
  return (
    <div>
      <div>
        <h2>
          {account.kind !== "cash"
            ? "Versements et retraits"
            : "Retraits et dépôts"}
        </h2>

        {Object.entries(operationsByMonth).length === 0 && (
          <p>
            {account.kind !== "cash"
              ? "Aucun mouvement pour le moment"
              : "Aucun versement pour le moment"}
          </p>
        )}
        <section>
          {Object.entries(operationsByMonth)
            .reverse()
            .map(([monthKey, operations]) => (
              <div key={monthKey}>
                <h3>{formatMonth(monthKey)}</h3>

                {operations.map((operation) => (
                  <div key={operation.id}>
                    <p>{operation.label}</p>
                    <p>{formatBalance(-operation.value)}</p>
                  </div>
                ))}
              </div>
            ))}
        </section>
        {account.kind === "cash" && (
          <section>
            <h2>Mouvements en espèces</h2>
            {movements.length === 0 ? (
              <p>Aucune dépense ni entrée pour le moment</p>
            ) : (
              movements.toReversed().map((movement) => {
                const date = movement.date.split("-").reverse().join("/");
                return (
                  <div key={movement.id}>
                    <p>{date}</p>
                    <p>{movement.label}</p>
                    <p>{formatBalance(movement.value)}</p>
                  </div>
                );
              })
            )}
          </section>
        )}
      </div>
    </div>
  );
}

export default AccountHistory;
