# Sidewalk stagger

A comic 3D arcade game. Get a drunk man down a sidewalk full of dog mess, with controls that get worse every time he drinks.

Plain HTML and JavaScript with three.js. There is no build step: serve the folder with any static web server and open `index.html`.

- `index.html`: page, menus and the cartoon portrait
- `game.js`: rules, controls and sound
- `world.js`: the 3D street, characters and lighting
- `a/`: models, textures and recorded motion

## Deploying on Vercel

Import this repository with the "Other" framework preset and leave the build command and output directory empty.

## Credits

- Walking motion from [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu), created with funding from NSF EIA-0196217. Clips prepared by the ara3d package (MIT).
- Character base from MakeHuman data (CC0), via the ara3d-data package.
- Textures and sky from the @pmndrs/assets and fitout-assets packages (CC0).
- [three.js](https://threejs.org) (MIT), loaded from jsDelivr.
