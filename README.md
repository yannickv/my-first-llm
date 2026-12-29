# Mon propre LLM, nourri aux Fables de La Fontaine

[![Tests](https://github.com/yannickv/my-first-llm/actions/workflows/test.yml/badge.svg)](https://github.com/yannickv/my-first-llm/actions/workflows/test.yml)

Je construis un petit modèle de langage à partir de zéro, en TypeScript et sans bibliothèque de machine learning. Son seul métier sera d'écrire à la manière de La Fontaine.

J'utilise l'IA tous les jours dans mon travail de développeur. Avec ce projet, je veux comprendre ce qui se passe sous le capot.

**📖 [Lire le journal de bord](docs/journal/README.md)** : ce que j'ai fait, raté et compris à chaque séance.

## Le principe

Un LLM devine la suite d'un texte. Le mien le fera caractère par caractère :

```mermaid
flowchart LR
    A["240 fables"] --> B["Découpage en caractères<br/>83 différents"]
    B --> C["Modèle"]
    C --> D["Caractère suivant<br/>le plus probable"]
    D -->|"on l'ajoute au texte<br/>et on recommence"| C
```

## Où j'en suis

| Phase | Objectif | État |
|---|---|---|
| 0 | Préparer le terrain : projet, tests, nettoyage des Fables | ✅ Terminée |
| 1 | Autograd : calculer dans quel sens corriger chaque paramètre | ⏳ La prochaine |
| 2 | Tenseurs : passer des nombres isolés aux matrices | À venir |
| 3 | Premier modèle de langage, qui génère du « faux La Fontaine » | À venir |
| 4 | Le Transformer, l'architecture des grands LLM | À venir |
| 5 | Améliorations | À venir |
| 6 | Démo en ligne | À venir |

Aujourd'hui, le dépôt contient donc la préparation des données. Le modèle lui-même arrive avec les prochaines phases.

## Essayer

Il faut Node.js 22.

```sh
npm install
cp .env.example .env
node ace generate:key       # crée la clé locale dans .env
node ace fables:prepare     # extrait et nettoie les 240 fables
npm test
```

La commande `fables:prepare` écrit toutes les fables dans `data/fables.txt`, le texte que lira le modèle.

## Dans le dépôt

| Dossier | Contenu |
|---|---|
| `app/llm/` | Le code du modèle |
| `commands/` | La préparation des Fables |
| `data/` | Le texte d'origine |
| `docs/journal/` | Le journal de bord |
| `tests/` | Les tests, lancés à chaque push |

Le projet s'appuie sur [AdonisJS](https://adonisjs.com), qui servira aussi à la démo.

## Contributions

Ce projet est public pour être lu. Comme je le fais pour apprendre par moi-même, je n'accepte ni pull request ni suggestion.

## Licence

Mon code est sous [licence MIT](LICENSE). Le texte des Fables vient du [projet Gutenberg, livre n° 56327](https://www.gutenberg.org/ebooks/56327), et garde ses propres conditions, indiquées dans le fichier d'origine.
