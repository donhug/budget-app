import {
  LuCornerDownRight,
  LuTrendingDown,
  LuTrendingUp,
} from "react-icons/lu";
import { formatMonth } from "../../utils/dates";
import { formatBalance } from "../../utils/format";
import { getDelta } from "../../utils/display";
import styles from "./MonthSummary.module.css";
function MonthSummary({
  currentMonth,
  balance,
  previousMonth,
  carryOver,
  isFirstMonth,
}) {
  const currentMonthLabel = formatMonth(currentMonth);
  const previousMonthLabel = formatMonth(previousMonth);
  const delta = isFirstMonth ? null : getDelta(balance, carryOver);
  const isNegativeDelta = delta !== null && delta < 0;
  return (
    <section className={styles.card}>
      <h2 className={styles.month}>{currentMonthLabel}</h2>
      <p className={styles.balance}>
        <span className={styles.balanceLabel}>Solde disponible</span>
        <span className={styles.balanceValue}>
          {balance === null ? "-" : formatBalance(balance)}
        </span>
      </p>
      {isFirstMonth === false && (
        <div className={styles.chips}>
          <p className={styles.chip}>
            <LuCornerDownRight aria-hidden="true" />
            Report de {previousMonthLabel} :{" "}
            {carryOver === null ? "-" : formatBalance(carryOver)}
          </p>
          {delta !== null && (
            <p
              className={`${styles.chip} ${isNegativeDelta ? styles.deltaDown : styles.deltaUp}`}
            >
              {isNegativeDelta ? (
                <LuTrendingDown aria-hidden="true" />
              ) : (
                <LuTrendingUp aria-hidden="true" />
              )}
              {delta > 0 ? "+" : ""}
              {formatBalance(delta)} ce mois
            </p>
          )}
        </div>
      )}
    </section>
  );
}
export default MonthSummary;
