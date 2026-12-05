import style from "./AccountHistory.module.css";
import { getAccountOperationsByMonth } from "../../services/savings";
import { formatMonth } from "../../utils/dates";
import { formatBalance } from "../../utils/format";
function AccountHistory({ account }) {
  const operationsByMonth = getAccountOperationsByMonth(account);
  return (
    <div>
      <div>
        <h2>Versements et retraits</h2>
        {Object.entries(operationsByMonth).length === 0 && (
          <p>aucun mouvement pour le moment</p>
        )}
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
      </div>
    </div>
  );
}

export default AccountHistory;
