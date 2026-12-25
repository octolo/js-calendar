# Contrats publics — version 0.1.0

Ce document décrit les API réellement exportées. Les contrats futurs sont
identifiés séparément dans PLAN-CIBLE.md. Les fichiers .d.ts sont générés.

## Dépendances et cycle de vie

@octolo/js-calendar-temporal est sans DOM. @octolo/js-calendar-pickers dépend
seulement de temporal, js-ui et js-overlay. Le cœur utilise temporal, js-ui,
js-overlay et js-dynamic-form. Les wrappers font uniquement le montage et
démontage du cœur. Le builder est réservé à la configuration et aux démos.

createCalendar(container, config) renvoie une instance Calendar.
await calendar.ready attend le premier chargement. Une erreur de source
n'empêche pas les autres sources. destroy() est idempotent : il annule les
requêtes en cours, les timers, les listeners, les overlays et détruit le DOM
qu'il possède. Les autres enfants du conteneur ne sont pas supprimés.

| Méthode                                        | Contrat                                                                                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| getState()                                     | date ISO, vue, calendrier, fuseau, locale, début de semaine, plage, jours, recherche, ordre des dimensions                          |
| getPage(query?)                                | page visible : jours, plage, mois, label. Sans argument, l'état courant. `calendarPage()` fait le même calcul sans monter le widget |
| getEvents()                                    | événements autorisés, des sources actives dans la plage chargée                                                                     |
| getVisibleEvents()                             | idem après filtres et recherche                                                                                                     |
| setDate(day), setView(view)                    | change la plage puis charge les sources                                                                                             |
| setCalendarSystem(system), setTimeZone(zone)   | recalcule la plage et relance les sources                                                                                           |
| setWeekStartsOn(0-6), setAgendaDays(n)         | change le début de semaine ou la durée d'agenda, puis recharge                                                                      |
| setAlternateCalendar(system?)                  | calendrier secondaire affiché dans les cellules                                                                                     |
| setLocale(locale)                              | localise les dates, sans recharger                                                                                                  |
| setSearch(text)                                | filtre texte local, ou recharge l'API de recherche si elle est configurée                                                           |
| navigate(delta), goToday()                     | décale la période ou revient à aujourd'hui                                                                                          |
| goToVisibleEvent(-1 \| 1)                      | va au précédent ou prochain événement visible hors de la page                                                                       |
| setAppearance(partial)                         | modifie l'apparence visible et celle des futurs overlays                                                                            |
| setGroupBy(order)                              | permutation des dimensions configurées                                                                                              |
| setFilterLeaves(keys, enabled), clearFilters() | active ou réinitialise des combinaisons de filtres, puis redessine                                                                  |
| setSourceEnabled(id, enabled)                  | active/désactive une source et rafraîchit                                                                                           |
| setEvents(events)                              | remplace la mémoire de config.events (source local)                                                                                 |
| refresh()                                      | force le chargement, bypass du cache                                                                                                |
| addEvent(sourceId,event)                       | crée via provider si autorisé                                                                                                       |
| updateEvent(sourceId,id,patch,action?)         | valide et délègue via provider                                                                                                      |
| removeEvent(sourceId,id)                       | supprime via provider                                                                                                               |
| on(event,listener)                             | abonnement ; renvoie une fonction de désabonnement                                                                                  |
| open({title,render})                           | ouvre contenu DOM dans un overlay, renvoie close                                                                                    |
| destroy()                                      | libération des ressources                                                                                                           |

Les événements de bus incluent event:click, event:created, event:updated,
event:deleted, date:change, view:change, source:toggle, sources:change,
calendar:change, timezone:change, locale:change, appearance:change,
filter:change, range:change, week:change, error. Les méthodes asynchrones peuvent rejeter
si leur paramètre est invalide ou si une mutation est refusée.

## Page visible

```js
import { calendarPage, createCalendar } from "@octolo/js-calendar";

calendarPage({
  calendarSystem: "gregory", // aussi "gregorian"
  format: "month",
  date: "2026-02-02",
  weekStartsOn: 1, // lundi par défaut ; 2 = mardi
});
// days: 2026-01-26 … 2026-03-01
// range: { start: "2026-01-26", end: "2026-03-02" }  // fin exclusive

const calendar = createCalendar(host, {
  date: "2026-02-02",
  view: "month",
  weekStartsOn: 1,
  showToolbar: false,
  showFilters: false,
  showTools: false,
});
calendar.getPage();
await calendar.setWeekStartsOn(2); // mardi → mardi
```

`range.end` reste exclusif. `days` est la liste civile de la page, prête à
construire une grille. `month` est le mois réel du système choisi, sans les
jours de remplissage.

## Configuration

```ts
interface CalendarConfig {
  sources?: Array<EventSource | RestSourceConfig>;
  events?: EventInput[]; // mémoire locale en plus des sources
  locale?: string;
  timeZone?: string;
  calendarSystem?: string;
  alternateCalendar?: string;
  date?: string; // date civile ISO, même en mode chinois ou hégirien
  view?: "year" | "month" | "week" | "day" | "agenda";
  weekStartsOn?: number; // 0 dimanche … 6 samedi ; 1 par défaut
  direction?: "auto" | "ltr" | "rtl";
  agendaDays?: number; // 1…365, 30 par défaut
  appearance?: Appearance;
  dimensions?: Dimension[];
  groupBy?: string[];
  showFilters?: boolean; // boutons Sources et Filtres, chacun dans une modale
  showToolbar?: boolean; // « ‹ date › », vue, ajout et paramètres
  showTools?: boolean; // recherche agenda et relance de synchro depuis le footer
  allowCreate?: boolean;
  autoRefreshMs?: number;
  search?: SearchConfig; // local par défaut ; url et/ou param pour une API
  overlay?: OverlayAdapter;
  hooks?: { onEventClick?: Function; beforeMutation?: Function };
  renderEvent?: (event: CalendarEvent) => HTMLElement;
}
```

Le fichier model/types.ts fait foi pour les signatures des fonctions.
Une source avec id local est réservée lorsque events est fourni. La vue Agenda
charge par période (30 jours extensibles, limite 365 dans cette version), pas
l'intégralité d'un historique infini.

## Modèle temporel

- Une date civile ISO est une chaîne YYYY-MM-DD. Un événement journée
  entière ne change pas de date selon le fuseau. Son end est exclusif ; si
  absent, un jour est ajouté.
- Un événement horaire utilise un instant ISO avec Z ou décalage explicite.
  Le moteur normalise à UTC puis affiche selon le fuseau de l'instance.
- Les plages de requête [start, end) incluent les événements chevauchant la
  période, pas seulement ceux qui y commencent. Un vote de deux semaines
  (`allDay`, `end` exclusif) apparaît sur chaque jour couvert.
- La saisie horaire dans une zone calcule l'instant via Intl. Les heures
  locales inexistantes sont rejetées. Les heures répétées utilisent
  l'occurrence antérieure par défaut (option earlier/later/reject via
  wallToInstant).
- Intl reconstruit les vraies limites de mois du système choisi. L'ancre
  interne reste une date ISO ; changer le calendrier ne déplace aucun événement.
  Disponibilité selon la version ICU du navigateur. Les calendriers
  d'observation religieuse et calendriers métier ne sont pas encore des adapters.

## Normalisation d'événements

```js
{
  id: "ag-42",
  title: "Assemblée générale",
  start: "2026-02-02T14:00:00+01:00",
  end: "2026-02-02T16:00:00+01:00",
  allDay: false,
  type: "AG",
  company: "alpha",
  location: "Paris",
  status: "confirmed",
  permissions: { view: true, edit: false, move: false, resize: false, delete: false, respond: true },
  metadata: { url: "/assemblies/42" }
}
```

sourceId est attribué par le chargeur ; l'identité est le couple (sourceId,
id). Le même id dans deux sources n'est pas un doublon. Les champs métiers
sont conservés ; la v0.1.0 ne normalise pas encore les récurrences, participants,
contraintes ou ressources. Les textes sont traités comme du texte et non du HTML.
`display: "info"` marque une information enrichissante, par exemple le saint du
jour. En vue mois, elle s'affiche en petit en bas de la cellule. Une source peut
fixer `display` pour tous ses événements ; un événement peut le surcharger.

## Fournisseurs

```ts
interface EventProvider {
  list(query: EventQuery): EventInput[] | Promise<EventInput[]>;
  create?(
    event: EventInput,
    signal?: AbortSignal,
  ): EventInput | Promise<EventInput>;
  update?(
    id: string,
    patch: Partial<CalendarEvent>,
    signal?: AbortSignal,
  ): EventInput | Promise<EventInput>;
  remove?(id: string, signal?: AbortSignal): void | Promise<void>;
}
```

EventQuery contient start/end (ISO civil), instantStart/instantEnd (UTC),
timeZone, AbortSignal, et éventuellement search / searchParam. Le fournisseur
doit renvoyer **tous** les événements de cette plage. La source indique id,
label, provider, color?, enabled?, editable?, creatable?, permissions?, cacheMs?.
Par défaut une source externe est readonly. Pour des API d'écriture custom,
implémenter create/update/remove. Ne pas marquer une source editable si elle
ne peut pas écrire. `creatable` dit si on peut y ajouter un événement ; omis,
il suit `editable`. Le bouton + propose uniquement les sources activées où
la création est possible. `display: "info"` reste en lecture seule.

La recherche agenda filtre par défaut les données déjà chargées. `search.url`
interroge une API dédiée ; `search.param` choisit l'argument (`search`, `q`,
…). Un `RestEventProvider` peut aussi fixer `searchParam`. Sans URL dédiée,
les sources REST reçoivent alors le texte, et les sources locales restent
filtrées en mémoire.

```js
createCalendar(host, {
  events,
  search: { url: "/api/events/search", param: "q" },
});
new RestEventProvider({ endpoint: "/api/events", searchParam: "search" });
```

Plusieurs sources peuvent être déclarées avec une configuration associative.
`fields` indique où lire chaque information (`title: "name"`,
`start: "period.begin"`). `itemsPath` localise la liste, `searchParam`
l'argument de recherche, `searchUrl` une URL de recherche distincte.

```js
createCalendar(host, {
  sources: [
    {
      id: "crm",
      label: "CRM",
      url: "/api/crm/events",
      itemsPath: "results",
      searchParam: "q",
      fields: {
        id: "uuid",
        title: "name",
        start: "period.begin",
        end: "period.finish",
        location: "place.label",
      },
    },
    {
      id: "rh",
      label: "RH",
      url: "/api/hr/events",
      searchUrl: "/api/hr/search",
      searchParam: "search",
      fields: { id: "id", title: "label", start: "from", end: "to" },
    },
  ],
});
```

RestEventProvider est un fournisseur de lecture avec options endpoint,
baseUrl, range ({startParam,endParam,format:"day"|"instant"}), params, headers,
credentials, fetch, map, fields, searchParam et searchUrl. Les itemsPath,
totalPath, totalPagesPath, nextPath et fields sont des chemins de propriétés
JSON, non du code.

| Type pagination | Options                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| none            | tableau ou itemsPath                                                    |
| page            | pageParam, firstPage, pageSize, limitParam, totalPath ou totalPagesPath |
| offset          | offsetParam, pageSize, limitParam, totalPath                            |
| cursor          | cursorParam, nextPath, itemsPath, pageSize                              |
| next            | nextPath lien relatif ou URL de même origine, itemsPath                 |

Chaque chargement va jusqu'à la fin des pages. Une boucle, une réponse
invalide, une erreur HTTP ou une limite maxPages atteinte entraîne une erreur
de source ; le résultat n'est pas annoncé comme exhaustif. La pagination
est séquentielle. Le chargeur ignore les réponses d'une requête périmée et
conserve un cache borné sur plages exactes par source. Un échec dans une source
ne bloque pas les autres. Le cache est en mémoire (pas IndexedDB).
L'API SaaS doit idéalement filtrer par **chevauchement**. Les filtres métier
sont appliqués localement en v0.1.0 ; le contrat distant est une cible.

## Filtres

```js
dimensions: [
  { id: "type", label: "Type", field: "type",
    values: { CA:"Conseil d'administration", AG:"Assemblée générale" } },
  { id: "company", label: "Société", field: "metadata.companyId",
    values: { alpha:"Alpha", beta:"Beta" } }
],
groupBy: ["type", "company"]
```

Une dimension peut utiliser une propriété directe, un chemin imbriqué, ou une
fonction get(event). Les tableaux représentent plusieurs valeurs. Un événement
correspond si au moins une combinaison complète est autorisée.
Les feuilles sont des combinaisons canoniques des dimensions triées par id :
inverser l'ordre de présentation ne change pas les sélections.
Les modales Sources et Filtres sont des formulaires dynamic-form : les
sources utilisent `appearance: "toggles"`, le regroupement
`appearance: "order"` et les catégories `appearance: "tree"`.
Les cases parents sont à trois états. Les compteurs sont le nombre
d'événements chargés associés à une branche. Les filtres sont définis sur les
combinaisons rencontrées : les valeurs nouvelles sont visibles par défaut.
Le prochain moteur devra permettre des règles persistantes indépendantes des
événements chargés et des catalogues de dimensions distants.

## Droits et modification

Les permissions de source et d'événement se combinent avec priorité au refus.
Les écritures nécessitent source.editable et l'opération correspondante dans
le provider. Un déplacement requiert move et ne doit pas contourner un refus
d'édition ; la durée change avec resize. L'édition d'un titre, d'un lieu, etc.
requiert edit. Une invitation peut avoir respond=true sans éditer l'événement.
Les modifications de id/sourceId/permissions sont ignorées par l'API
d'édition ; le SaaS reste propriétaire de l'autorité réelle.

Le calendrier n'est **pas** un contrôle d'accès serveur. N'envoyer au navigateur
que les données autorisées, et vérifier chaque requête de mutation côté SaaS.

```js
hooks: {
  async beforeMutation({ event, patch, action }) {
    return await mySaas.validateEventChange(event.id, action, patch);
  }
}
```

Le glisser-déposer conserve l'heure locale de départ et la durée absolue ;
les événements journée entière conservent leur nombre de jours. La
v0.1.0 permet de changer de jour (pas de glissement à la minute dans la grille).

## Clic et modales externes

```js
hooks: {
  onEventClick(ctx) {
    if (ctx.event.type !== "AG") return;
    ctx.open({
      title: ctx.event.title,
      render(host, close) {
        const widget = mySaas.mountInvitationForm(host, {
          eventId: ctx.event.id,
          canRespond: ctx.can("respond"),
          onSaved: async () => { await ctx.refresh(); close(); }
        });
        return () => widget.destroy();
      }
    });
    return false; // annule la fiche native
  }
}
```

Le calendrier possède le conteneur ; l'application hôte possède le montage,
les données et la logique métier. La fonction de nettoyage est appelée quand
l'overlay ferme ou se détruit. Le rendu personnalisé renderEvent fournit
du DOM non interactif à l'intérieur d'un bouton événement. Ne jamais rendre
du HTML brut issu d'une API non fiable.
L'adaptateur overlay peut être remplacé par un objet avec
open(content, appearance): () => void et destroy(): void.

## Apparence

theme: default | glass | none, size: small | normal | large,
colorScheme: auto | light | dark, radius, borderWidth, themeColor,
themeTextColor, accentColor, cellGap, cells: {radius,borderWidth}
et events: {radius,borderWidth}.
Les primitives sont appliquées avec js-ui ; les overlays et formulaires
reçoivent les paramètres compatibles avec leurs API publiées.
L'épaisseur de bordure de l'overlay est traduite pour les valeurs px.
CSS non injecté ; classes et tokens jsc/jscp. Le thème none enlève le rayon
et la bordure par défaut, pas les styles structurels. Les tokens
--jsc-custom-radius, --jsc-custom-border-width, --jsc-cell-radius,
--jsc-event-radius peuvent être surchargés.

Les couleurs d'événements sont indépendantes de la palette de l'application.
Le contrat de thème partagé et les portails imbriqués feront l'objet de
tests supplémentaires dans les bibliothèques Octolo.

## Pickers indépendants

```js
import {
  createDatePicker,
  createDateRangePicker,
  createDatePopover,
  createDateRangePopover,
  mountDateField,
} from "@octolo/js-calendar-pickers";
import "@octolo/js-calendar-pickers/style.css";

const picker = createDateRangePicker(host, {
  date: "2026-02-02",
  value: { start: "2026-02-09", end: "2026-02-13" },
  min: "2026-02-01",
  max: "2026-03-31",
  calendarSystem: "gregory",
  isDisabled: (day) => day === "2026-02-18",
  appearance: { theme: "glass", radius: "8px", borderWidth: "1px" },
  onChange: (value) => console.log(value),
});
picker.destroy();
```

La valeur range du picker représente des dates **inclusives**, à convertir
explicitement vers une fin exclusive pour créer un événement journée entière.
La période est limitée à 366 jours dans ce prototype. Le widget refuse
une date ou une plage contenant des jours indisponibles.

mountDateField(input, options?, host?) ajoute un déclencheur et un popover
à un champ natif date et renvoie la fonction de démontage ; il laisse le
champ source de vérité pour le formulaire. Exemple d'adaptation à
js-dynamic-form dans un widget enregistré par l'intégrateur :

```js
const widget = {
  mount({ control, host, notifyChange }) {
    if (!(control instanceof HTMLInputElement) || control.type !== "date")
      return;
    return mountDateField(
      control,
      {
        onChange: () => notifyChange(),
      },
      host,
    );
  },
};
// Enregistrement du widget selon le contrat du formulaire.
// Le type d'apparence 'calendar' n'est pas encore implémenté par js-dynamic-form.
```

Ce pont ne modifie pas js-dynamic-form et permet une évolution ultérieure
sans cycle de dépendances. Les pickers horaires, dates/heure, récurrences,
disponibilités et les widgets de range natifs sont à ajouter.
