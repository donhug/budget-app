# HF-Budget — Notes de conception

## Le projet

Application de gestion de budget mois par mois

- En ligne : https://hf-budget.vercel.app (Vercel, dossier racine Compte)
- Stack : React 19, Vite, React Router v7, CSS Modules, localStorage, Vercel (Web Analytics)
- Workflow : une branche par fonctionnalité + Pull Request vers main, Conventional Commits (feat, fix, refactor, docs, style, chore, perf)
- main = production : chaque merge est déployé automatiquement
- Chaque branche poussée a un déploiement de prévisualisation sur Vercel : tester dessus avant de merger
- Après un merge : git switch main, git pull, git fetch --prune, git branch -d `<branche>`
- Avant une grosse branche : un tag sur main pour pouvoir revenir en arrière (ex. `v1.3-avant-refonte`, créé le 21/12)
- PR Dependabot (mises à jour de dépendances) : à merger après les autres PR si elles ne touchent pas package.json, puis git pull et npm install. Si npm install modifie seulement package-lock.json (ex. lignes `"libc"` retirées par un npm plus ancien que celui de Dependabot) : `git restore package-lock.json`, ne pas commiter ce bruit
- Formatage : Prettier installé dans le projet (`npm run format`), lint avec `npm run lint`

## Modèle de données — décisions

- Modèle B : les mois sont CHAÎNÉS. Le solde d'un mois prend en compte le report du mois précédent.
- SOURCE DE VÉRITÉ = les opérations saisies + les règles. Tout le reste (totaux, reports, soldes de fin de mois) est CALCULÉ, jamais stocké.
- Le solde initial est volontairement à 0 : l'app suit un budget, pas le relevé exact d'un compte. Pour partir d'une somme existante, l'utilisateur ajoute une opération ponctuelle « solde de départ » en entrée. La clé initialBalance reste stockée (toujours à 0) pour garder la porte ouverte.
- RÈGLES (loyer, paye, crédit, abonnements) = opérations qui se répètent, avec une date de début et une date de fin optionnelle.
- Une règle se MATÉRIALISE en opération à la naissance d'un mois. Une fois matérialisée, l'opération appartient au mois (passé FIGÉ).
- Modifier une règle = effet sur les mois FUTURS uniquement. LE PASSÉ NE BOUGE JAMAIS. Seul le mois en cours peut être mis à jour, et seulement si l'utilisateur le demande (case « inclure le mois en cours »).
- Cas particulier délibéré : quand une règle à venir est avancée au mois en cours, son opération est créée automatiquement pour ce mois.
- Les règles terminées sont affichées mais pas modifiables (choix délibéré).
- ruleId sur une opération = TRACE d'origine, jamais un lien vivant. Ne jamais s'en servir pour mettre à jour les opérations en masse.
- Report affiché en sous-texte, CALCULÉ depuis le solde du mois précédent.

## Formes de données

- Opération : { id, ruleId, label, value, type, origin }
- value SIGNÉ (négatif = dépense)
- type : "expense" | "income"
- origin : "rule" | "manual"
- ruleId : id de la règle d'origine, ou null si saisie manuelle
- Règle : { id, label, value, type, start, end }
- start / end au format "YYYY-MM", end = null si sans fin
- **Clés localStorage :**
  - "rules", "initialBalance", "firstMonth", "lastMonth"
  - "operations-YYYY-MM" (une clé par mois)
  - "lastSave" : date ISO de la dernière sauvegarde (export ou import). Information d'interface, pas une donnée budgétaire : non exportée. Ne jamais renommer une clé déjà en production sans migration.
- Format de mois "YYYY-MM" : se compare et se trie directement en chaîne. Formaté en clair (« septembre 2026 ») uniquement à l'affichage.

### Fichier de sauvegarde (export / import)

```
{
  "meta": {
    "app": "HF-Budget",
    "schemaVersion": 1,
    "exportedAt": "2026-10-19T22:58:00.000Z"
  },
  "rules": [ { id, label, value, type, start, end }, ... ],
  "initialBalance": 0,
  "firstMonth": "2026-09",
  "lastMonth": "2026-10",
  "months": {
    "2026-09": [ { id, ruleId, label, value, type, origin }, ... ],
    "2026-10": [ ... ]
  }
}
```

- Reflète le localStorage : règles une seule fois à la racine, uniquement des opérations dans les mois. Aucune valeur calculée.
- schemaVersion (META_SCHEMA_VERSION) = version de la FORME DES DONNÉES, pas de l'app. Ne change que si la structure change (épargne, V2…). La version de l'app est VERSION_APP (affichée dans le footer).
- Import = REMPLACEMENT (pas de fusion) : validation « tout ou rien » avant toute écriture, proposition d'exporter les données actuelles, confirmation avec la date de la sauvegarde, puis rechargement de la page.

## Architecture

- services/storage.js : seule couche qui touche au localStorage (à réécrire seule le jour du passage à une BDD)
- getRules / setRules(rules), getOperations(month) / setOperations(month, ops), getInitialBalance / setInitialBalance, getFirstMonth / setFirstMonth, getLastMonth / setLastMonth, deleteRule(ruleId), deleteOperation(month, operationId)
- replaceAllData(data) : efface toutes les clés "operations-*" puis écrit la sauvegarde (data déjà validé)
- setLastBackup / getLastBackup : date de la dernière sauvegarde (clé "lastSave")
- notifyBudgetUpdated : chaque setter budgétaire diffuse l'événement "budget-updated" (BUDGET_UPDATED_EVENT) APRÈS l'écriture
- services/budget.js : getMonthTotal, getBalance (récursif, renvoie 0 si firstMonth absent), materializeRules, generateMonths (plafond 120 mois), groupRulesByStartMonth, getAllOperationsByMonth, getSquirrelMood, getBiggestExpense
- services/backup.js : buildObjectExport (objet de sauvegarde), validateObjectImport (renvoie un message d'erreur ou null)
- utils/dates.js : getCurrentMonth, getNextMonth, getPreviousMonth, formatMonth, toMonthKey, parseMonthKey, isMonthKey (regex), getYearsOption(startYear), startOfDay, getDaysSince (jours de calendrier), getSaveLabel
- utils/format.js : formatBalance, qui formate TOUS les montants en euros (Intl.NumberFormat fr-FR)
- utils/display.js : petits calculs d'affichage à partir de nombres déjà calculés (getDelta(current, reference) : écart, ou null si une valeur manque)
- utils/checks.js : isPlainObject (objet, non null, pas un tableau)
- utils/downloadObject.js : downloadObject(data, fileName), générique (Blob + lien temporaire)
- hooks/ : useClock (heure mise à jour chaque seconde), useBudgetVersion (compteur incrémenté à chaque "budget-updated")
- styles/tokens.css : variables CSS (palette brune du logo, clair / sombre, espacements, rayons, échelle de 6 tailles de texte --font-xs à --font-2xl)
- constants/ : NAV_LINKS, MONTHS, META_APP / META_SCHEMA_VERSION, VERSION_APP, ERROR_* (messages d'import), BUDGET_UPDATED_EVENT, PROVERBS, SQUIRREL_MOODS
- pages/ : CurrentMonth ("/"), ChangesRules ("/rules-changes"), UnderConstruction (dashboard, savings, account), NotFound ("\*")
- components/ : MonthSummary, OperationList, OperationFormModal, DeleteConfirmation, MonthPicker, Sidebar, MobileNav, Header, Footer, RuleList, EditModal, ScrollBubble
- App : layout + routes + génération des mois au démarrage (état isReady). Les pages ET le Footer ne s'affichent qu'une fois la génération terminée : ils initialisent leurs states depuis le stockage (fonction d'initialisation de useState).

## Patterns utilisés

- Props vers le bas, callbacks vers le haut
- Bouton optionnel affiché seulement si sa prop est fournie (onEdit &&, onDelete &&, onDeleteOperation &&)
- Un state qui contient l'objet sélectionné sert aussi de signal ouvert / fermé (ruleToEdit, ruleToDelete, operationToDelete)
- Retours anticipés : chaque `if` teste le mauvais cas et sort avec son message (validateObjectImport, handleImport)
- Recalcul sur changement de données : useBudgetVersion fournit dataVersion, utilisé comme dépendance de useMemo (Footer)
- utils/ génériques (ne connaissent pas le budget) ; services/ connaissent le modèle ; la base (budget.js) ne dépend pas des fonctionnalités (backup.js)

---

## Fait — V1 (terminée et en ligne)

### Fonctionnalités

- Saisie : modale unique, case « récurrente », dates de début / fin, validation groupée des erreurs, montant normalisé (le signe vient du type)
- Saisie ponctuelle : les dates de récurrence masquées ne bloquent plus la validation
- Suppression : opération ponctuelle directe ; opération de règle avec choix « juste ce mois-ci » / « supprimer la règle » / « annuler »
- Report masqué sur le mois racine ; mois affichés en clair
- Montants formatés en euros avec décimales (1 240,50 €)
- generateMonths blindé : sortie si lastMonth >= mois courant, ne régénère jamais un mois qui contient déjà des opérations, plafond de 120 mois
- Navigation React Router, page active en surbrillance, page 404 avec lien de retour
- MonthPicker (deux `<select>`) : remplace `<input type="month">`, non supporté par Firefox desktop ; date de fin optionnelle
- toMonthKey / parseMonthKey : assembler / découper "YYYY-MM"
- **Page Modifications :**
  - règles actives / à venir (groupées par mois de début) / terminées
  - modification et suppression des règles actives et à venir
  - case « inclure le mois en cours » pour les règles déjà commencées
  - choix « juste ce mois-ci » à la suppression d'une règle commencée
  - règle commencée : date de fin antérieure au mois en cours interdite
- Footer : avertissement « données stockées uniquement dans ce navigateur »

### Qualité et mise en ligne

- Lint à zéro (une exception documentée dans App)
- vercel.json : toutes les routes redirigées vers index.html
- SEO : title, meta description, lang="fr", robots.txt, Open Graph, JSON-LD
- Favicon + icône iPhone (PNG), images en WebP
- Lighthouse mobile 100 partout (tester sur npm run build + npm run preview, en navigation privée)
- WAVE : 9,7
- Vercel Web Analytics

---

## Fait — V1.1

### Sauvegarde

- Export JSON : bouton « Sauvegarder » dans le footer, fichier daté hf-budget-YYYY-MM-DD.json, date de dernière sauvegarde affichée
- Import JSON : JSON.parse protégé (try/catch), validation complète (origine, version du format, structure, chaque mois et chaque opération), proposition d'exporter avant, confirmation, remplacement, rechargement
- Message du footer : rappel de sauvegarder régulièrement

### Footer

- Nouvelle mise en page : horloge, compteur de mois, dernière sauvegarde, coin de l'écureuil (humeur, plus grosse dépense, proverbe), version de l'app
- Bulle flottante : aller à la sauvegarde / revenir en haut

### Corrections et refactor (revue de code)

- Plus de plantage au premier lancement : Footer derrière isReady + getBalance renvoie 0 sans firstMonth
- MonthPicker : la liste des années inclut toujours l'année de la valeur affichée (échéance du 1er janvier 2027 réglée)
- EditModal : la date de fin proposée n'est plus dans le passé
- Dernière sauvegarde : jours de calendrier (startOfDay) au lieu de tranches de 24 h
- Focus clavier visible partout (:focus-visible global + bouton « Importer ») ; nom accessible de la bulle = texte visible
- getAllOperationsByMonth déplacé dans budget.js ; humeurs de l'écureuil dans les constantes ; tous les setters budgétaires notifient
- Prettier installé ; vulnérabilités hautes (vite, zod) corrigées par npm audit fix

---

## V1.1 — reste à faire

### Robustesse

- **generateMonths :**
  - si le plafond de 120 est atteint, ne pas marquer lastMonth sur le mois courant (les mois manquants ne seraient jamais rattrapés)
  - si seule la clé lastMonth manque, ne pas écraser les données existantes
- Changement de mois avec l'app ouverte (la génération n'a lieu qu'au démarrage)
- try/catch dans storage.js : lecture corrompue (JSON invalide), écriture impossible (stockage plein ou indisponible)
- Modales : annuler les temporisations si la modale est fermée pendant l'animation de validation
- « Inclure le mois en cours » sans effet si l'opération du mois a été supprimée : le signaler ou masquer la case
- Classes CSS référencées mais inexistantes dans les modales (heading, typeGroup, error)

### Accessibilité

- Modales : fermeture par Échap, focus placé dans la modale puis restauré, rôle dialog
- Labels des `<select>` du MonthPicker (mois / année, début / fin)
- Focus visible sur les boutons radio Dépense / Entrée
- Contrastes signalés par WAVE (boutons en thème sombre)
- Erreurs de formulaire annoncées ; bouton « X » nommé (« Fermer »)
- Message « Aucune opération » dans OperationList (comme RuleList)
- Libellés longs sans espace : gérer la coupure (mobile)

### Fonctionnalités

- Mention « non appliquée au mois en cours » pour les règles actives sans opération ce mois-ci
- Champ de fréquence pour les règles (mensuelle, trimestrielle, annuelle…)

### Épargne

- Voir la section « V1.3 — Épargne » plus bas.

### Raffinements / idées

- Erreurs de la modale affichées sous chaque champ (un state d'erreur par champ)
- Extraire la logique pure de handleSubmit hors du composant (validation, construction des objets)
- Factoriser les deux modales (OperationFormModal / EditModal) et leur CSS identique
- Noms à harmoniser : updatedRules (contient une seule règle), accend → accent dans tokens.css
- Variante de suppression : supprimer la règle mais garder l'opération du mois en cours (selon les retours utilisateurs)
- Image d'aperçu Open Graph 1200 × 630 (og:image actuel à corriger ou à retirer)
- Fusion de fichiers JSON, avec détection des conflits : demander à l'utilisateur quelle opération garder (ex : salaire à 1500 dans l'app, à 1700 dans le JSON).
- Export CSV des opérations (une ligne par opération + colonne mois), pour l'analyse dans un tableur, pas pour la sauvegarde.
- Ajustement bancaire : au début d'un mois (ou à la première ouverture du mois), PROPOSER de saisir le solde réel de la banque, afficher l'écart et créer une opération d'ajustement si l'utilisateur accepte. Jamais automatique (un ajustement cache la cause de l'écart : abonnement oublié, règle fausse…). Opération identifiable (libellé « Ajustement », éventuellement origin "adjustment" → nouvelle version du format de sauvegarde).

### Refactor prévu (avant la V1.5)

- Découper validateObjectImport (validateMeta, validateStructure, validateMonths)
- Footer : lastSave calculé avec useMemo + dataVersion (supprimer le setLastSave manuel)
- Après import : remplacer le rechargement par une key sur les Routes (version des données) ou un state remonté
- Remplacer alert / window.confirm de l'import par une modale de l'app
- Renommer MAX_MONTHS_TO_GENERATE (sert aussi à la lecture)
- outline-offset sur la règle :focus-visible globale
- Mettre à jour ESLint pour la vulnérabilité modérée de minimatch (sans npm audit fix --force)

---

## Fait — V1.2 — Mois passés et historique (branche feat/month-history, terminée le 12/11/2026)

### Décisions

- **Navigation dans les années :** bandeau des années de firstMonth jusqu'à l'année en cours, et rien d'autre (pas d'années futures affichées : une nouvelle case apparaît au 1er janvier). L'année affichée vient de l'URL.
- **États d'un mois dans la grille** (getMonthState dans utils/dates.js, valeurs dans MONTHS_STATE) :
  - "before" : avant firstMonth, n'existe pas (gris foncé), non cliquable
  - "past" : entre firstMonth et le mois en cours, cliquable
  - "current" : mois en cours (vert), cliquable, aria-current="date". CHOIX VOLONTAIRE : la couleur suffit visuellement, pas d'indice textuel « en cours »
  - "future" : après le mois en cours (gris clair), non cliquable (pas de lien du tout)
- **Routes :** "/" redirige vers "/month" (Navigate replace) en attendant le dashboard ; "/month" = mois en cours ; "/month/:monthKey" = mois passé ; "/calendar/:year?" = grille d'une année ("/calendar" sans année redirige vers l'année en cours ; année invalide ou hors bornes → 404). Libellé du menu : « Historique » ; composant : Years (nom à harmoniser au refactor).
- **Page d'un mois passé protégée :** format invalide (isMonthKey, mois 01 à 12) → 404 ; mois en cours → redirection vers /month ; tout ce qui n'est pas "past" → 404. Ne jamais faire confiance à l'URL.
- **Deux pages distinctes :** CurrentMonth et PastMonths (réutilisation de MonthSummary, OperationList). Les opérations d'un mois passé sont LUES dans le stockage (jamais recalculées avec materializeRules : le passé est figé).
- **Affichage d'un mois passé :** solde cumulé + report (comme le mois en cours) ; le total du mois est sous chaque liste.
- **Modification du passé — EXCEPTION VOLONTAIRE à « le passé ne bouge jamais » :** cette règle concerne les RÈGLES. Dans un mois passé, on peut AJOUTER et SUPPRIMER des opérations PONCTUELLES (origin "manual").
- **Opérations issues de règles d'un mois passé : intouchables.** Pour corriger un montant (facture qui varie, prélèvement différent), ajouter une opération ponctuelle de compensation (principe de l'écriture de correction en comptabilité). Question ouverte : autoriser la suppression d'une opération de règle (prélèvement non passé, abonnement suspendu).
- **Pas de modification d'une opération ponctuelle pour l'instant :** supprimer puis ajouter de nouveau couvre le besoin. À reconsidérer avec le modèle à dates (modifier montant ET date aurait alors du sens).
- Les reports et soldes étant CALCULÉS, corriger un mois passé met à jour automatiquement les mois suivants et le solde en cours : avertissement affiché dans la modale d'ajout ET dans la confirmation de suppression.
- **Menu mobile :** pas de surlignage « Historique » sur un mois passé (CHOIX VOLONTAIRE : le menu mobile est fermé pendant la navigation).
- **Sidebar :** le mois passé est reconnu avec useMatch("/month/:monthKey"), puis vérifié (isMonthKey + état "past") ; le mois est affiché en sous-titre d'« Historique ».
- **Ton de l'app :** alternance volontaire du « tu » et du « vous » (cordial et amical).
- Grille de l'Historique volontairement sobre (21/12) : le solde de chaque mois suffit, pas de pastille animée sur le mois en cours (le contour le signale déjà).

### Phase 1 — affichage seul

- [x] Route propre pour le mois en cours (/month)
- [x] Grille de l'année en cours avec les quatre états et les liens
- [x] Navigation entre les années : bandeau (nav aria-label « Années ») de l'année de firstMonth à l'année en cours, une case apparaît chaque nouvelle année ; getListYears dans utils/dates.js ; isYearKey pour l'URL
- [x] Page d'un mois passé en lecture (résumé, report, opérations) ; OperationList : bouton de suppression optionnel (onDelete &&)

### Phase 2 — ajout / suppression

- [x] PastManualModal : libellé / montant / type, SANS la case « récurrente » (une règle créée depuis un mois passé ne se matérialiserait pas dans les mois déjà générés) ; la date viendra avec le modèle à dates
- [x] Avertissement en haut de la modale : changement du solde du mois, des mois suivants et du mois en cours
- [x] Suppression d'une opération ponctuelle avec confirmation (DeletePastConfirmation)
- [x] CSS (grille avec le solde de chaque mois, bandeau des années, page du mois passé, modale, confirmation)
- [x] Sidebar : « Historique » surligné sur un vrai mois passé (useMatch + format + état "past"), avec le mois en sous-titre

### Revue de la branche (Claude + ChatGPT, 11-12/11)

- [x] JSDoc de dates.js à jour (isYearKey, getMonthState, getListYears, startOfDay) ; noms corrigés (previousMonth, carryOver, PastManualModal…) ; fragments inutiles retirés
- [x] Textes : orthographe, typographie (« … », espaces avant : ? !), majuscules des libellés, titres de listes sans deux-points, bouton « Ajouter » en majuscules via CSS (text-transform)
- [x] role="alert" sur les erreurs des trois modales
- [x] PastMonths : mois précédent calculé après la validation de l'URL

### À reprendre au refactor

- Factoriser les modales (OperationFormModal, EditModal, PastManualModal) et les confirmations (DeleteConfirmation, DeletePastConfirmation)
- PastMonths : rafraîchissement via useBudgetVersion plutôt que par un state voisin (fermeture de modale / confirmation)
- MonthSummary : la prop currentMonth désigne en fait le mois affiché (renommer)
- Harmoniser les noms : composant Years / route /calendar / libellé « Historique »
- Modales (toutes) : annuler les temporisations si la modale est fermée pendant l'animation (sinon l'ajout se fait quand même) ; role="dialog", focus placé / confiné / restauré, fermeture par Échap ; focus visible sur les radios Dépense / Entrée
- Sidebar : aria-current sur « Historique » quand un mois passé est affiché (aujourd'hui, surbrillance seulement visuelle)
- Grille de l'année : getBalance appelé pour chaque mois cliquable (remonte jusqu'au premier mois à chaque fois) : à optimiser si l'historique devient long
- CSS : classes heading / error absentes du module de PastManualModal, styles de case à cocher inutilisés, règle .grid .grid a (Years) qui ne correspond à rien ; classe info de DeletePastConfirmation à styliser

### Finitions de texte (en toute fin)

- « Reste de octobre » → élision devant une voyelle (« d'octobre », « d'avril », « d'août ») dans MonthSummary
- Humeurs de l'écureuil : minuscule après « L'écureuil est : »

---

## V1.3 — Épargne (branche feat/savings)

### Décisions

- **Compte d'épargne :** `{ id, catalogId, name, kind, initialBalance, ceiling, rate }`, rangés dans une nouvelle clé localStorage `"accounts"` (tableau). Getter / setter : `getAccounts` / `setAccounts` (storage.js).
  - `id` : identifiant du compte (`crypto.randomUUID()`), dit QUI est le compte. `catalogId` : lien vers l'entrée du catalogue (ex. `"livretA"`), dit DE QUEL PRODUIT il vient ; `null` pour un compte « Autre ». Jamais de lien par le nom (renommable) ni par l'index (change si on insère).
  - `kind` : `"livret"` (taux, intérêts estimés, affichage « Solde ») ou `"placement"` (PEA, CTO, assurance-vie : pas de taux ni d'intérêts estimés, affichage « Montant versé »).
  - `initialBalance` : SAISI par l'utilisateur à la création (un livret a déjà de l'argent), contrairement au solde initial du budget (toujours 0).
  - `ceiling` : plafond, `null` s'il n'y en a pas (CTO). `rate` : taux d'intérêt, `null` pour un placement, optionnel pour un compte créé à la main.
  - **Plafond et taux NON stockés pour un compte du catalogue** (`null` dans le compte) : relus dans le catalogue, pour suivre automatiquement les changements officiels (taux révisé le 01/02 → tous les Livrets A suivent). Stockés seulement si l'utilisateur pouvait les saisir : compte « Autre », ou entrée avec `rateEditable` (Livret Jeune : taux selon la banque) / `ceilingEditable` (PEA : PEA jeune 20 000 €, PEA-PME).
  - **Règle de lecture** (services/savings.js) : `getAccountRate(account)` = `account.rate ?? entrée?.rate ?? null` (compte prioritaire, catalogue en secours) ; `getAccountCeiling(account)` idem ; `getCatalogEntry(catalogId)` retrouve l'entrée par `.find()`. Toujours un nombre ou `null` → tester `!== null` (un taux de 0 reste affiché).
- **Placements (PEA, CTO, assurance-vie) suivis en MONTANT VERSÉ**, sans tenir compte de la bourse : l'app affiche ce qui a réellement été versé, jamais une valeur de marché (libellé « Montant versé », pas « Solde »). Le plafond du PEA (150 000 €) porte justement sur les versements. Valorisation boursière : peut-être un jour, pas prévue.
  - **Vente d'actions dans un PEA / CTO : RIEN à saisir.** L'argent reste dans l'enveloppe, le montant versé ne change pas. Surtout pas un retrait + un versement : l'argent passerait par le budget du mois alors qu'il n'en est jamais sorti.
- **Catalogue** (constants/) : nom, kind, plafond, taux par défaut. Valeurs vérifiées le 13/11/2026 (taux en vigueur du 01/08/2026 au 31/01/2027, prochaine révision le 01/02/2027) :

| Produit                   | kind      | Plafond                | Taux par défaut                |
| ------------------------- | --------- | ---------------------- | ------------------------------ |
| Livret A                  | livret    | 22 950 €               | 1,70 %                         |
| LDDS                      | livret    | 12 000 €               | 1,70 %                         |
| LEP                       | livret    | 10 000 €               | 2,50 %                         |
| Livret Jeune              | livret    | 1 600 €                | 1,70 % (minimum, selon banque) |
| CEL                       | livret    | 15 300 €               | 1,25 %                         |
| PEA                       | placement | 150 000 € (versements) | —                              |
| CTO                       | placement | aucun                  | —                              |
| Assurance-vie             | placement | aucun                  | —                              |
| Autre (création manuelle) | au choix  | saisi (optionnel)      | saisi (optionnel)              |

- Hors catalogue : Livret Bleu (= Livret A du Crédit Mutuel, doublon) ; livrets bancaires, super livrets, comptes à terme (plafond / taux selon la banque → création manuelle) ; PEL (versements obligatoires, taux figé à l'ouverture : ne colle pas au modèle de versements libres) ; LEE, PEP, PEAC (rares ou fermés aux nouvelles ouvertures).
- Les plafonds changent rarement ; les TAUX changent deux fois par an (février / août) → on met à jour le catalogue et on redéploie ; les comptes du catalogue suivent seuls (voir ci-dessus).
- Champs du catalogue en plus : `rateEditable` (true : Livret Jeune) et `ceilingEditable` (true : PEA). Ajouter un produit au taux ou plafond libre = passer un `false` à `true`, sans toucher au JSX.
- « Autre » n'est PAS une entrée du catalogue : `<option>` ajoutée à la main après le `.map()`, `catalogId: null` dans le compte.
- Compte « Autre » : nom et nature (livret / placement) obligatoires ; plafond et taux optionnels (une enveloppe de liquide n'a ni l'un ni l'autre).
- **Virement = une opération (ou une règle) avec un `accountId`.** Pas de type "transfer" séparé.
- **Convention de signes (vue du compte courant) :** valeur négative = versement VERS le livret ; valeur positive = retrait DEPUIS le livret.
- **Deux soldes distincts :** le solde du mois (compte courant, inchangé) et le solde de chaque livret.
- **Pages :**
  - **/savings = vue d'ensemble :** une tuile par compte avec le nom ; au centre, une JAUGE solde ÷ plafond (en %) pour un livret, la somme pour un placement. Livret sans plafond (« Autre ») → la somme, pas de jauge. Au-dessus de 100 % (possible : les intérêts peuvent dépasser le plafond) → jauge bloquée à 100 % visuellement, ou signalée. Clic sur la tuile → page du compte. Tuile « + » pour créer un compte (CreateAccountModal).
  - **/savings/:accountId = page d'un compte** (useParams, comme /month/:monthKey) : solde, taux, plafond, intérêts estimés (livret), bouton versement / retrait ; plus tard l'historique, la modification, la suppression.
- **Solde d'un livret : CALCULÉ, jamais stocké** = initialBalance − somme des valeurs de ses opérations, sur tous les mois (getAllOperationsByMonth). Ex : versement de −50 € dans le budget → +50 € sur le livret.
- **Intérêts : ESTIMÉS, calculés, jamais stockés ni ajoutés au solde** (≈ solde × taux sur l'année, affiché à côté du solde), pour les `"livret"` seulement. Le vrai calcul (par quinzaines) n'est pas reproduit.
- **Suppression d'un livret :** autorisée, avec un avertissement.
  - Les RÈGLES liées au livret (virement automatique) sont supprimées (ou terminées).
  - Les OPÉRATIONS passées liées restent dans le budget (l'argent a réellement quitté le compte courant ; le passé est figé). Leur `accountId` devient une TRACE, comme `ruleId` (affichage « compte supprimé »).
- **Versements / retraits :** depuis la page du compte (/savings/:accountId). L'opération apparaît dans le mois en cours et dans l'Historique.
  - Décidé le 20/11 : **PAS de bouton épargne sur la page du mois**. Versements / retraits uniquement depuis la page du compte voulu : un seul endroit, plus logique, et le mois en cours reste léger.
  - Opération créée par `handleTransfer` (SavingsAccount) : `{ id, ruleId: null, label, value, type, origin: "manual", accountId }` ; versement → `value` négative, `type: "expense"` ; retrait → positive, `"income"`. Libellé vide → « Versement vers [compte] » / « Retrait depuis [compte] ». TransferModal reçoit `mode` ("deposit" / "withdraw"), `accountName`, `balance`, `ceiling` (des nombres, jamais les versions formatées) et envoie `{ label, amount }` (montant positif ; la page met le signe). Garde-fous : montant à 0 ; retrait > solde ; versement si plafond et solde + montant > plafond.
- **Compte supprimé :** le libellé enregistré (« Versement vers Livret A ») reste lisible. Une mention « compte supprimé » serait calculée à l'affichage (aucun compte ne porte plus cet `accountId`), jamais écrite dans l'opération.
- **Cash (liquide) — option A retenue le 23/11, FAIT le 30/11 :** entrée « Liquide » en tête du catalogue (`id: "cash"`, `kind: "cash"`, ni plafond ni taux). Troisième `kind` retenu : le bouton Dépense / Entrée s'affiche si `kind === "cash"`. Tests sur `kind` inversés pour accueillir de futurs types : `kind !== "placement"` → « Solde » ; taux masqué si placement OU cash.
  - **Libellés propres au cash** (`isCash` dans SavingsAccount, prop `isCash` de TransferModal) : `deposit` = « Retrait au distributeur » (la banque VERSE dans le liquide), `withdraw` = « Dépôt à la banque ». Les modes ne changent pas, seuls les textes.
  - TransferModal a 4 modes : `deposit`, `withdraw`, `spend`, `receive`. `isOutgoing` (withdraw OU spend) → garde-fou du solde ; plafond pour `deposit` seulement. Titres et bouton via des objets indexés par le mode (`titles[mode]`), plus de ternaire.
  - `handleTransfer` : `isInternal` (spend OU receive) → mouvement `{ id, date: getToday(), label, value }` ajouté au compte par un `.map()` + spread d'objet (`{ ...item, movements: [...(item.movements ?? []), newMovement] }`) ; sinon opération du mois comme avant.
  - `getToday()` (utils/dates.js) : date LOCALE "YYYY-MM-DD" (pas `toISOString`, en UTC) — premier morceau du modèle à dates.
  - **Mouvements internes** pour quand le cash diminue (ou augmente) SANS toucher au solde du mois : une liste dans le compte, `movements: [{ id, date, label, value }]`.
  - Solde = `initialBalance − opérations du budget (accountId) + mouvements internes`. Le code du budget (getBalance, mois en cours, totaux) ne bouge pas.
  - Tout reste dans `"accounts"` → exporté par le format v2 sans rien de plus. Servira aussi plus tard (ex. intérêts réellement versés sur un livret en fin d'année).
  - Option B écartée : opérations du budget « hors solde » (`origin: "adjustment"` exclu du mois) → toucherait getMonthTotal / getBalance, au cœur de ce qui marche.
- **Modifier un compte (phase 2) :** nom, solde initial (erreur de saisie à la création : 500 € saisis, 750 € en réalité), taux / plafond s'ils sont modifiables. Le solde affiché suit, puisqu'il est calculé à partir de `initialBalance`. Jamais de « modification du solde » directe.
- **Format de sauvegarde version 2 — FAIT le 03/12** (META_SCHEMA_VERSION → 2 ; VERSION_APP → "V1.3", à ne pas confondre) : `accounts` dans l'export (avec `movements`).
  - **migrateV1toV2(data)** (backup.js) : `{ ...data, meta: { ...data.meta, schemaVersion: 2 }, accounts: [] }`. PAS de `accountId: null` ajouté aux anciennes opérations : `operation.accountId` vaut `undefined`, et `undefined === account.id` est faux → même effet que `null`.
  - **Appelée dans Footer, juste après JSON.parse**, si `data?.meta?.schemaVersion === 1` (le `?.` protège d'un JSON quelconque ; sinon la validation s'en charge). La validation reste stricte (`=== META_SCHEMA_VERSION`) : une v1 arrive déjà migrée, une version supérieure est refusée.
  - **Validation des comptes** : tableau ; chaque compte objet, `id` chaîne, `initialBalance` nombre, `movements` tableau s'il existe (absent sur les anciens comptes).
  - `replaceAllData` appelle `setAccounts(data.accounts)`. Testé : import v2 (comptes restaurés) et v1 (zéro compte).

### À affiner en codant

- ~~Données existantes sans champ `accountId`~~ — tranché : un `accountId` absent vaut `undefined` et se comporte comme `null`, aucune migration du stockage.
- Règles vers l'épargne : materializeRules devra recopier `accountId` de la règle vers l'opération.
- Statistiques futures : exclure les opérations avec un `accountId` des dépenses / revenus.

### Phase 1 (démo le 24/11 ; merge sur main une fois le format v2 fait)

- [x] Catalogue (constants/accounts.js) avec `rateEditable` / `ceilingEditable`
- [x] `getAccounts` / `setAccounts` (storage.js) ; service savings.js (`getCatalogEntry`, `getAccountRate`, `getAccountCeiling`)
- [x] Création d'un compte : CreateAccountModal (select du catalogue + « Autre », champs bloqués selon le catalogue, validation), construction du compte dans la page (plafond / taux stockés seulement s'ils étaient modifiables)
- [x] Page /savings : liste des comptes (useBudgetVersion + useMemo), tuiles provisoires (nom, solde initial, taux, plafond)
- [x] `getAccountBalance(account)` (savings.js) : initialBalance − somme des opérations du compte (tous les mois, filtre sur `accountId`)
- [x] Tuiles avec jauge (`getAccountFillPercent` : vrai % arrondi à 0,1, `null` sans plafond) ou somme ; « ! » si plafond atteint ; clic → page du compte
- [x] Page du compte /savings/:accountId (SavingsAccount) : solde, taux, plafond, intérêts estimés (livret) ; NotFound si le compte n'existe pas
- [x] Versement / retrait ponctuel depuis la page du compte (TransferModal + handleTransfer)
- [x] Versement bloqué s'il dépasse le plafond (garde-fou de TransferModal ; était prévu en phase 2 comme simple alerte)

- [x] Suppression de comptes (27/11) : mode suppression sur /savings (`isDeleteMode` + `selectedIds`), tuiles en `<button>` cochables (`.includes`, `.filter`, spread), DeleteAccountConfirmation avec les noms ; `keepAccounts = accounts.filter(account => !selectedIds.includes(account.id))`. Opérations passées conservées (aucune règle liée n'existe encore).
- [x] Cash (30/11) : entrée Liquide, mouvements internes, `getAccountBalance` = initialBalance − opérations + mouvements
- [x] Format de sauvegarde v2 (03/12) : export, migrateV1toV2, validation, replaceAllData

Avant le merge :

- [x] Historique de la page d'un compte (05-06/12) — **option A : DEUX listes séparées**, plus lisibles qu'une liste mélangée (les opérations n'ont qu'un mois, pas de date → ordre approximatif) :
  - « Versements et retraits » (« Retraits et dépôts » pour le cash), regroupés par mois, du plus récent au plus ancien. Service `getAccountOperationsByMonth(account)` (savings.js) : ne garde que les mois contenant des opérations du compte, sans `.flat()`.
  - « Mouvements en espèces » (date du jour de chaque mouvement), seulement s'il y en a.
  - SIGNE : une opération stockée −50 (versement, vue du budget) s'affiche +50 dans l'historique du compte ; les mouvements s'affichent tels quels.
  - Composant `AccountHistory` (prop `account`), affiché dans SavingsAccount. Option B (liste unique chronologique) : avec le modèle à dates V3.
  - Fait : `.map()` des mois (`Object.entries(…).reverse()`) puis `.map()` des opérations ; titre « Retraits et dépôts » pour le cash ; section « Mouvements en espèces » (cash seulement, `<h2>`), date affichée `split("-").reverse().join("/")` ; un message vide par section.
  - Piège rencontré : `.reverse()` MODIFIE le tableau d'origine. Sur `account.movements`, le StrictMode (double affichage en dev) le retournait deux fois → « ne fait rien ». Retourner une copie : `movements.toReversed()` (ou `[...movements].reverse()`). Sur `Object.entries(…)`, pas de souci : tableau neuf à chaque affichage.
- [x] CSS de l'historique, merge sur main le 06/12 (PR #20)

### Phase 2

- [ ] Modifier un compte (nom, solde initial, taux / plafond si modifiables)
- [ ] Règles avec `accountId` (virement automatique vers un livret) — materializeRules devra recopier `accountId`
- [ ] Historique long : n'afficher que les derniers mouvements sur la page du compte, et une modale « Tout l'historique » quand la liste devient trop longue
- [ ] Mouvements en espèces regroupés par mois comme la 1re section (`date.slice(0, 7)` donne la clé de mois)
- [ ] Statistiques futures : exclure les opérations avec un `accountId` des dépenses / revenus
- [ ] Mention « compte supprimé » sur une opération dont l'`accountId` ne correspond plus à aucun compte (calculée à l'affichage)
- [ ] Mini graphique : courbe du solde mois par mois dans la page d'un compte (initialBalance + cumul de getAccountOperationsByMonth), SVG à la main, sans bibliothèque
- [ ] Plus tard : répartition de l'épargne entre les comptes sur /savings (barre ou donut)

---

## Fait — Refonte CSS (branche style/refonte-css, mergée le 21/12, PR #22)

Tag `v1.3-avant-refonte` (a9b73cc) = main juste avant la refonte. VERSION_APP inchangée (V1.3).

- **Tokens** (styles/tokens.css) : palette brune tirée du logo, couleurs on-fill et overlay, rayons, contraste du mode sombre corrigé ; échelle de 6 tailles de texte (--font-xs à --font-2xl) à la place des tailles en dur
- **Navigation et listes** : icônes dans la sidebar et le menu mobile, listes allégées
- **Icônes** : Font Awesome remplacé par Lucide (`react-icons/lu`), sauf l'icône GitHub du footer (`react-icons/fa6`, Lucide n'a pas les logos de marques)
- **MonthSummary** : carte vitrine, variation par rapport au mois précédent (getDelta, utils/display.js), logo en filigrane
- **Règles et changements** : actions toujours visibles, période en pastille
- **En-tête de la page Épargne** : total épargné et intérêts estimés sur un an
  - `getTotalAccountsBalance(accounts)` et `getTotalInterestAccounts(accounts)` (services/savings.js), écrites par Hugo : jamais stockées, 0 si la liste est vide, comptes sans taux ignorés
  - Ligne des intérêts masquée si aucun compte n'a de taux ; sans compte, « Vous n'avez pas encore créé de compte » au lieu du total
- **Footer** : carte brun foncé centrée, colonnes à la largeur de leur contenu
- Volontairement inchangés : page d'un compte et son historique, grille de l'Historique (sobre)
- Même jour : PR Dependabot #21 mergée (react-router 8.5.1, vite 8.4.4, cross-spawn 7.1.2)
- À faire ensuite (nouvelle branche) : tuile « total épargné » du futur dashboard, graphiques d'épargne (phase 2, voir ci-dessus)

---

## Modèle de données à dates (format de sauvegarde version 3)

### Pourquoi

Rapprochement avec un vrai relevé bancaire (07/11/2026) : un écart de quelques centaines d'euros, sans erreur de saisie. Causes :

- pas d'opération « solde de départ » → à saisir tout de suite, sans code ;
- règles du mois comptées alors qu'elles n'étaient pas encore passées à la banque → l'app raisonne au MOIS, la banque au JOUR ;
- frais bancaires hors zone euro non suivis sur un abonnement → réglé en ajustant le montant de la règle.
- deux opérations rangées dans le mauvais mois, faute de date.

### Décisions

- **Date sur les opérations :** `date: "YYYY-MM-DD"`. **Jour sur les règles :** `day` (1–31). Matérialisation : si le jour n'existe pas dans le mois (31 en février), on prend le dernier jour du mois.
- **Statut prévu / passé : CALCULÉ, jamais stocké** (date <= aujourd'hui → passé). Permet :
  - un solde « à ce jour » (proche de la banque, jamais garanti identique : délais de passage) ;
  - le prochain prélèvement ;
  - un solde de fin de mois prévisionnel (option).
  - Week-end : pas de décalage au jour ouvré pour commencer (un prélèvement du samedi apparaît « passé » avant la banque). À revoir si gênant.
- **Trois champs séparés, chacun une seule information :**

| Champ     | Question                                      | Valeurs                          |
| --------- | --------------------------------------------- | -------------------------------- |
| type      | Dans quel sens va l'argent ? (donne le signe) | "expense" / "income" (inchangé)  |
| origin    | D'où vient l'opération ?                      | "rule" / "manual" / "adjustment" |
| accountId | Mouvement vers l'épargne ?                    | null, ou id d'un compte (V3)     |

- **origin "adjustment" :** solde de départ et corrections de rapprochement. Exclus des statistiques de dépenses / revenus (sinon ils gonflent les revenus). Les mouvements avec accountId sont aussi exclus des stats, mais comptent dans le solde du compte courant.
- **Centimes en entiers (optionnel) :** si on le fait, le faire DANS cette même migration (une seule migration au lieu de deux). Formatage (÷ 100) uniquement à l'affichage. Les erreurs des flottants restent invisibles à l'affichage aujourd'hui : pas urgent.
- **Migration :** fonctions par étapes (migrateV1toV2 pour l'épargne, puis migrateV2toV3 pour les dates), enchaînées à l'import et au démarrage. Une sauvegarde v1 passe par toutes les étapes. Opérations sans date : date par défaut à décider (1er du mois ?). META_SCHEMA_VERSION → 3.
- La validation de l'import accepte les versions <= version actuelle (puis migre), et refuse les versions supérieures (sauvegarde d'une app plus récente).

### Plus tard

- Case « pointé » sur les opérations (seul moyen d'une égalité stricte avec la banque)
- Import du CSV bancaire avec rapprochement automatique (même montant à quelques centimes près, date à ±5 jours)

---

## Feuille de route — novembre 2026 (réordonnée le 09/11)

1. ~~**V1.2 historique, phase 1 :** grille des années, routes, page d'un mois passé en lecture~~ — FAIT
2. ~~**V1.2 historique, phase 2 :** ajouter / supprimer des opérations ponctuelles dans un mois passé~~ — FAIT (V1.2 terminée le 12/11, en 4 jours au lieu de ~2 semaines prévues)
3. **Épargne (V1.3) :** phase 1 mergée le 06/12 (PR #20) ; refonte CSS et en-tête Épargne mergés le 21/12 (PR #22). Phase 2 : voir la section « V1.3 — Épargne »
4. **Modèle à dates :** dates et jours, statut calculé, solde à ce jour, origin "adjustment", centimes (si retenu), format version 3, migrateV2toV3 ; ajouter le champ date à la modale des mois passés
5. **Plus tard :** pointage, import CSV bancaire, ajustement bancaire proposé en début de mois
6. **Idées retenues (16/12, dans l'ordre) :** objectifs d'épargne (ex. « Vacances : 1 200 € pour juin », jauge, montant mensuel nécessaire) ; catégories d'opérations + statistiques (champ category à prévoir dans la migration v3 pour éviter une v4) ; dashboard (solde du mois, prochain prélèvement, total épargné, écureuil) ; données de démo pour la première visite ; app téléphone (PWA) après la V2 avec backend.

Une étape mergée avant de commencer la suivante. Si ça déborde : mieux vaut une étape solide qu'une étape bâclée.
Sans code, tout de suite : ajouter l'opération « solde de départ » dans le premier mois.

---

## Option BDD

- Base de données : Supabase (données + authentification), front sur Vercel, réécriture de storage.js uniquement
- Profil utilisateur via Context, données serveur via TanStack Query
- Option C : matérialisation à la volée avec notion de mois clos, pour que les modifs de règles se reflètent sur les mois non clos
- Numéro de version du schéma de données, pour les migrations
