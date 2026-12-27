# de_supelec

Un Counter-Strike-like multijoueur qui tourne dans le navigateur, sur la map **de_supelec** (d'après une map CS 1.6 de 2013).
On crée une partie, on envoie le lien (ou le code à 5 caractères) et les autres rejoignent. Il n'y a rien à installer.

## Jouer

1. Ouvrir le site, choisir un pseudo, **Créer une partie**.
2. Copier le lien d'invitation (`/?r=CODE`) et l'envoyer. Les autres peuvent aussi saisir le code.
3. Choisir une équipe. La partie démarre dès qu'il y a au moins un joueur de chaque côté (avant, c'est l'échauffement : réapparition et 16 000 $).

| Touche | Action |
|---|---|
| ZQSD / WASD | se déplacer (les touches physiques sont reconnues, quelle que soit la disposition du clavier) |
| Espace / Ctrl ou C / Maj | sauter / s'accroupir / marcher (silencieux) |
| Clic gauche / clic droit | tirer / lunette AWP, silencieux USP et M4A1, mode rafale du Glock, coup puissant au couteau |
| R / G / E | recharger / lâcher l'arme / désamorcer |
| 1-5, molette, A/Q | changer d'arme, arme précédente |
| B / M / Tab | acheter / équipe / scores |
| Y / U | chat général / équipe |
| Flèches | viser au clavier (utile si la souris ne peut pas être capturée) |

### Sur téléphone ou tablette

Le même lien marche sur mobile : les commandes tactiles s'affichent toutes seules (`?touch=1` ou `?touch=0` pour forcer). Le jeu se joue à l'horizontale.

| Geste | Action |
|---|---|
| Pouce gauche | se déplacer : pousser un peu pour marcher sans bruit, à fond pour courir |
| Pouce droit | viser en glissant, y compris depuis les boutons de tir, saut, etc. |
| **AUTO** | tir automatique : tire dès que le viseur est sur un ennemi visible (activé par défaut, un appui le coupe) |
| Boutons | tirer, sauter, s'accroupir (reste enclenché), recharger, lunette / silencieux / rafale, lâcher l'arme |
| Barre du bas | toucher une arme pour la prendre |
| **Poser** / **Désamorcer** / panier | apparaissent quand ils servent ; maintenir pour poser ou désamorcer |

- Le tir automatique a un temps de réaction de 0,13 s, tire par rafales de loin, et ne tire ni sur un allié, ni à travers un mur. L'AWP attend la lunette et l'arrêt.
- L'aide à la visée ralentit la vue près d'un ennemi visible et la rapproche doucement de lui, seulement quand un doigt est posé. Les deux se coupent dans le menu.
- Android passe en plein écran horizontal. L'iPhone ne le permet pas à une page web : Partager → « Sur l'écran d'accueil » pour jouer en plein écran.
- La résolution baisse d'elle-même si le téléphone ne suit pas.

Règles reprises de CS 1.6 : freeze time, achat en zone de spawn, économie (800 $ au départ, 300 $ par frag, bonus de défaite progressif), bombe C4 (pose en 3 s sur les sites A/B, explosion à 40 s, désamorçage en 10 s, 5 s avec le kit), vitres cassables, armes ramassables, pas de tir allié. Le match se gagne en 16 manches.

## Lancer en local

```bash
npm install
npm start          # http://localhost:3000
npm test           # moteur, règles, réseau de bout en bout
```

Node ≥ 22.15. Le port se règle avec `PORT`. En production, mettre `NODE_ENV=production` (cache des fichiers en mémoire).

## Architecture

- `shared/` est exécuté à l'identique par le serveur et par le navigateur :
  - `mapdata.js` : lecture de la map compilée.
  - `collision.js` : déplacement d'une boîte de joueur ou d'une balle à travers les brosses convexes de la map, objets, échelles, sites de bombe.
  - `pmove.js` : mouvement joueur porté de `pm_shared` (HL/CS 1.6) : friction, air-strafe, marches, accroupi, échelles, stamina du saut.
  - `touch-assist.js` : aides tactiles (manche virtuel, tir automatique, aide à la visée), utilisées par le client seul ; le serveur ne fait pas de différence entre les joueurs.
  - `sim.js` : simulation par commande (mouvement et armes) avec la dispersion, le recul (`KickBack`) et la précision de CS 1.6, sur un aléa partagé.
- `server/` : serveur autoritaire à 64 ticks/s, salles par code, snapshots à 32 Hz, **lag compensation** (rembobinage jusqu'à 400 ms), anti speed-hack (crédit de commandes), règles de manche, bombe et économie.
- `client/` : `touch.js` pour les commandes tactiles, three.js, prédiction côté client avec réconciliation, interpolation des autres joueurs (100 ms), lightmaps précalculées, matériaux photo (normal et roughness maps), bloom, tone mapping ACES, MSAA, personnages animés, sons réels (enregistrements CC0) et synthétisés (WebAudio).

## Modifier la map

La map est à nous : ses sources sont dans `maps/src/`, un fichier `.map` par zone (format Valve 220, qui s'ouvre dans [TrenchBroom](https://trenchbroom.github.io) avec le profil Half-Life). `shared/maps.js` dit quelles zones composent chaque carte :

| Carte | Fichier | Contenu |
|---|---|---|
| École | `de_supelec.dsm` | L'intérieur de l'école, porte sud fermée. Match |
| Résidences | `residences.dsm` | Les résidences I et II et le bois entre les deux. Match |
| Campus entier | `campus.dsm` | Tout, porte sud ouverte. Balade : ni manches ni bombe |

On ajoute une zone en ajoutant un fichier et en le citant dans `shared/maps.js`.

```bash
npm run map                          # recompile les trois cartes (environ 3 min, lumière comprise)
node tools/map/compile.mjs ecole     # une seule carte ; --fast : sans la lumière indirecte
```

- Unités : 1 ≈ 1 pouce. Étages à z = 17 et z = 237. Une texture nouvelle se déclare dans `maps/textures.json` (taille) et se dessine dans `client/render/materials.js` ou `textures.js`.
- Côtés jamais visibles : texture `NULL`. Murs invisibles pour les joueurs seulement : `clip`. Meubles : entité `func_detail`. Avec `"solid" "0"`, il est dessiné mais on passe au travers : à mettre sur ce qui dépasse à peine d'un mur (porte peinte), sinon les joueurs s'y accrochent en longeant le mur. Lampes : entités `light` ; soleil et ciel : `light_environment`.
- Arbres : entités `env_tree` (`kind` : oak, pine ou poplar ; `height`), dont le client dessine le feuillage. Surfaces du dehors : `luxel` dans `textures.json` espace les points de lumière.
- `test/map.test.mjs`, `campus.test.mjs` et `residences.test.mjs` vérifient que les cartes compilées sont à jour, qu'elles n'ont pas de trou et qu'elles se parcourent.
- `maps/original/de_supelec.bsp` est la map de 2013 ; `tools/map/decompile.mjs` en a tiré les premières sources.

## Crédits et licences

- Map **de_supelec** : map CS 1.6 de 2013, fournie par le propriétaire du dépôt. Les textures WAD d'origine (dont `supelec.wad`) ne sont pas disponibles : les panneaux (Cafet', RU, logo…) sont redessinés en procédural.
- Matériaux du campus (`client/render/campus.js` : sol en pierre, plafond à lames, panneaux de couleur, bois, sols) et fresque du hall : redessinés en procédural, avec le « Lipdub Supélec 2010 » et le clip « Computer Camp Love » de Datarock comme références visuelles. Aucune image de ces vidéos n’est utilisée.
- Textures photo, **CC0 1.0** :
  - [ambientCG](https://ambientcg.com) : PaintedPlaster017, Tiles043, OfficeCeiling005, WoodFloor051, Concrete034, Metal032 ;
  - [Poly Haven](https://polyhaven.com) : brick_wall_001, corrugated_iron, metal_plate, plywood, dirty_carpet, et le ciel `kloofendal_48d_partly_cloudy_puresky`.
- Personnage : « Animated Base Character » de [Quaternius](https://quaternius.com), via [poly.pizza](https://poly.pizza/m/cwYvO5UauX), **CC-BY 3.0** (attribution : Quaternius). Il est recoloré par équipe et équipé d'un gilet et d'un casque.
- Armes : modèles de [Quaternius](https://quaternius.com) via poly.pizza, **CC0 1.0** (fusils d'assaut, fusil de précision, mitraillette, pistolets, couteau).
- Sons, **CC0 1.0**, tous sur [OpenGameArt](https://opengameart.org) : coups de feu de « The Free Firearm Sound Library » (bart), recharges (SpringySpringo, zer0_sol, BMacZero), pas (qubodup, « Fantozzi's Footsteps »), verre (TinyWorlds), explosion (TinyWorlds), couteau (remaxim). Les autres sons sont synthétisés.
- [three.js](https://threejs.org) (MIT), [ws](https://github.com/websockets/ws) (MIT).
- Le logo Supélec, redessiné, appartient à son propriétaire (aujourd’hui CentraleSupélec) ; il sert seulement de décor.
- Counter-Strike est une marque de Valve. Ce projet n'est pas affilié à Valve et n'utilise aucun de ses assets.
