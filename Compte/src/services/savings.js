import { SAVINGS_CATALOG } from "../constants/accounts";
import { getAllOperationsByMonth } from "./budget";

/**
 * Retrouve l'entrée du catalogue correspondant à un identifiant.
 *
 * @param {string|null} catalogId - l'identifiant d'une entrée du catalogue (ex. "livretA"), `null` pour un compte « Autre »
 * @returns {object|undefined} - l'entrée du catalogue, ou `undefined` si aucune ne correspond
 */
export function getCatalogEntry(catalogId) {
  return SAVINGS_CATALOG.find((entry) => entry.id === catalogId);
}

/**
 * Donne le taux d'un compte d'épargne.
 * Le taux stocké dans le compte (saisi par l'utilisateur) est prioritaire ;
 * sinon, on lit celui du catalogue, pour suivre les changements de taux officiels.
 *
 * @param {object} account - le compte d'épargne
 * @returns {number|null} - le taux annuel en % (1.7 = 1,7 %), ou `null` s'il n'y en a pas
 */
export function getAccountRate(account) {
  const accountEntry = getCatalogEntry(account.catalogId);
  const rate = account.rate ?? accountEntry?.rate ?? null;

  return rate;
}

/**
 * Donne le plafond d'un compte d'épargne.
 * Le plafond stocké dans le compte (saisi par l'utilisateur) est prioritaire ;
 * sinon, on lit celui du catalogue.
 *
 * @param {object} account - le compte d'épargne
 * @returns {number|null} - le plafond en euros, ou `null` s'il n'y en a pas
 */
export function getAccountCeiling(account) {
  const accountEntry = getCatalogEntry(account.catalogId);
  const ceiling = account.ceiling ?? accountEntry?.ceiling ?? null;

  return ceiling;
}

/**
 * Calcule le solde d'un compte d'épargne : jamais stocké, toujours recalculé.
 * Solde = solde initial − somme des opérations du compte (tous les mois confondus)
 *         + somme des mouvements internes (`account.movements`, compte Liquide).
 * Opérations, signe vu du COMPTE COURANT : un versement vaut −50 dans le budget,
 * donc +50 sur le compte ; un retrait vaut +30 dans le budget, donc −30 sur le compte.
 * Les opérations sans `accountId` (dépenses, revenus) sont ignorées.
 * Mouvements internes, signe vu du COMPTE lui-même (aucun effet sur le budget) :
 * une dépense en espèces vaut −20, une entrée +50 → ils sont AJOUTÉS, pas soustraits.
 * Un compte sans `movements` (créé avant les mouvements) compte comme une liste vide.
 *
 * @param {object} account - le compte d'épargne
 * @returns {number} - le solde du compte, en euros
 */
export function getAccountBalance(account) {
  const allOperationByMonth = getAllOperationsByMonth();
  const listOperation = Object.values(allOperationByMonth);
  const allOperations = listOperation.flat();
  const accountOperations = allOperations.filter(
    (operation) => operation.accountId === account.id,
  );
  const sumOperation = accountOperations.reduce(
    (total, operation) => total + operation.value,
    0,
  );
  const movements = account.movements ?? [];
  const sumMovements = movements.reduce(
    (total, operation) => total + operation.value,
    0,
  );
  const accountBalance = account.initialBalance - sumOperation + sumMovements;
  return accountBalance;
}

/**
 * Calcule le taux de remplissage d'un compte : solde ÷ plafond, en %.
 * Renvoie le VRAI pourcentage, arrondi à une décimale, y compris au-dessus de 100
 * (possible : les intérêts peuvent faire dépasser le plafond). Le blocage à 100 %
 * pour la jauge se fait à l'affichage, pas ici.
 *
 * @param {object} account - le compte d'épargne
 * @returns {number|null} - le pourcentage (ex. 5.2 pour 5,2 %), ou `null` si le compte
 *    n'a pas de plafond (ou un plafond à 0) : pas de jauge possible, on affiche le solde
 */
export function getAccountFillPercent(account) {
  const balance = getAccountBalance(account);
  const ceiling = getAccountCeiling(account);

  if (ceiling === null || ceiling === 0) {
    return null;
  }
  const accountPercent = (balance / ceiling) * 100;
  const roundPercent = Math.round(accountPercent * 10) / 10;

  return roundPercent;
}

/**
 * Estime les intérêts d'un compte sur un an : solde × taux ÷ 100.
 * ESTIMATION seulement, jamais stockée ni ajoutée au solde : le vrai calcul des
 * livrets (par quinzaines, versés une fois par an) n'est pas reproduit.
 *
 * @param {object} account - le compte d'épargne
 * @returns {number|null} - les intérêts estimés sur un an, en euros,
 *    ou `null` si le compte n'a pas de taux (placement, cash, « Autre » sans taux)
 */
export function getInterest(account) {
  const rate = getAccountRate(account);
  const balance = getAccountBalance(account);

  if (rate === null) {
    return null;
  }
  const interest = (balance * rate) / 100;
  return interest;
}

/**
 * Regroupe par mois les opérations du budget liées à un compte (versements / retraits),
 * pour l'historique de la page du compte.
 * Seuls les mois qui contiennent au moins une opération du compte sont gardés.
 * Les valeurs sont celles du budget (vues du compte courant) : à l'affichage,
 * inverser le signe pour les voir depuis le compte (versement −50 → +50).
 * Les mouvements internes (`account.movements`) ne sont pas inclus.
 *
 * @param {object} account - le compte d'épargne
 * @returns {object<string, Array>} un objet dont chaque clé est un mois "YYYY-MM"
 *    et chaque valeur la liste des opérations du compte ce mois-là
 *    (ex : { "2026-11": [op1], "2026-10": [op2, op3] }), ou `{}` s'il n'y en a aucune
 */
export function getAccountOperationsByMonth(account) {
  const result = {};
  const allOperationByMonth = getAllOperationsByMonth();
  for (const [monthKey, monthOperation] of Object.entries(
    allOperationByMonth,
  )) {
    const accountOperations = monthOperation.filter(
      (op) => op.accountId === account.id,
    );
    if (accountOperations.length !== 0) {
      result[monthKey] = accountOperations;
    }
  }
  return result;
}

/**
 * Calcule le total épargné : la somme des soldes de tous les comptes d'épargne.
 * Jamais stocké, toujours recalculé (chaque solde vient de `getAccountBalance`).
 * Une liste vide donne 0 : c'est à l'affichage de décider s'il montre « 0 € »
 * ou un message « aucun compte ».
 *
 * @param {Array<object>} accounts - la liste des comptes d'épargne
 * @returns {number} - le total des soldes, en euros (0 si la liste est vide)
 */
export function getTotalAccountsBalance(accounts) {
  let total = 0;
  for (const account of accounts) {
    total = total + getAccountBalance(account);
  }
  return total;
}
/**
 * Calcule le total des intérêts : la somme des intérêts de tous les comptes d'épargne.
 * les intérêts sont estimés sur un an, si un compte n'a pas de taux il est ignoré.
 * Jamais stocké, toujours recalculé (chaque interet vient de `getInterest`).
 * Une liste vide donne 0 : c'est à l'affichage de décider s'il montre « 0 € »
 *
 * @param {Array<object>} accounts - la liste des comptes d'épargne
 * @returns {number} - le total des intérêts, en euros (0 si la liste est vide)
 */
export function getTotalInterestAccounts(accounts) {
  let total = 0;
  for (const account of accounts) {
    const interest = getInterest(account);
    if (interest !== null) {
      total = total + interest;
    }
  }
  return total;
}
