# Draw branches

Choose an upright tree or woody shrub. Press **B**, use the pencil in the viewport, or choose **Workspace → Draw branches**. The editor pauses wind and turntable motion while you work.

![A hand-drawn English Oak with the selected branch and its three handles](../images/screens/draw-branches.webp)

[Download the editable oak](../files/drawn-english-oak.json). In Studio, choose **Open**, select the JSON, press **B** and select **Branch 1**. Drag its white base higher up the trunk. **Branch 7** moves with it.

## Six tabs

| Tab | Use it to |
| --- | --- |
| **Picture** | Add a front and a side picture, split them by colour, compare them with the tree and take over their colours. |
| **Branches** | Draw, bend, mirror and list branches. Set the brush. |
| **Crown** | Fill a shape or a picture with branches. |
| **Leaves** | Change all leaves or those of one branch. Spray leaves and twigs. |
| **Bark** | Choose the bark, colour its foot and patches, and shape the trunk. |
| **Pieces** | Save branches and flat cards and place them again on any tree. |

For complete examples, follow the [tree tutorials](../trees/overview.md).

## From the ground up

1. Choose **Start from ground**. Begin at the ground marker or place the base anywhere in the view and drag upwards. The first completed stroke replaces the tree. **Undo** restores it. Press **Esc** before finishing to cancel a stroke.
2. Choose a brush under **Next stroke**. **Leafy** grows side shoots, **Twig** creates a thinner branch with fewer shoots and **Bare** draws the wood alone. Hover over wood to see the snap point and a dashed preview. Click to sprout, or hold and draw a different curve. New branches can begin on earlier strokes or generated twigs.
3. Scroll during the stroke to move its end closer or farther away. For a different drawing plane, drag empty space to orbit first. Scrolling between strokes zooms. **F** frames the result.
4. Turn on **Automatic crown** before you draw the trunk to grow side branches and leaves with it. For a trunk you already have, select it in **Drawn branches** and choose **Grow crown** to add procedural side branches. Use **Remove crown** to return to your own strokes. A bare branch also has **Grow foliage**.
5. Choose **Done**. In the regular Shape inspector, **Edit drawing** reopens the tool and **Scale height** resizes the drawn tree. **Save** writes an editable JSON project. Open it and press **B** to continue. Exported meshes include the generated bark and foliage. The drawing guides stay in Studio.

## Trace a reference image

Recreate a tree you know from a photo or a drawing. A picture taken from far away, straight from the side, works best.

1. Choose **Add image** under **Reference image**. You can also drop a file on the view or paste one. PNG, JPEG and WebP work.
2. Studio looks straight at the picture through a flat, **Orthographic** view. If the background is plain or transparent, it also stands the tree in the picture on the ground marker and scales it.
3. To line it up yourself, choose **Move image**, then drag the picture and scroll to resize it. **Height** sets how tall the picture is in metres.
4. Choose **Start from ground** and trace the trunk, then the branches.
5. Orbit at any time to give branches depth. The picture stays in place, and **Match view** returns to it.

| Control | Result |
| --- | --- |
| **Front**, **Side** | Use two pictures, one from the front and one from the right. |
| **Behind tree**, **In front** | Put the picture behind your strokes, or over them to compare. |
| **Opacity** | Fade the picture. |
| Mirror button | Flip the picture left to right. |

Studio finds the foot of the trunk and stands it on the ground marker, also when low limbs or grass touch the ground.

### Split a picture by colour

Choose **By colour**. The wood of the picture moves behind your model and its leaves move in front of it. **Wood**, **Leaves** and **Both layers** choose what you see. If leaves end up in the wood layer, move **Leaf colours** to the right. This needs a plain or transparent background.

### Compare with a heat map

Choose **Heat map**. Red parts of the picture are missing in your tree, blue parts of your tree are too much and green parts match. The three buttons below show the match in percent for the **Outline**, the **Wood** and the **Leaves**. The map updates when the tree changes. Check the **Side** picture as well.

### Take over the colours

**Match colours** reads the bark, the foot of the trunk, patches on the bark, the leaves and the new growth from the picture. Adjust the result in the **Leaves** and **Bark** tabs.

The picture stays on your computer. **Save** stores a copy in the project file. Share links and exported models leave it out.

## Grow a crown in a shape

Under **Crown shape**, choose **Round**, **Spreading**, **Column**, **Cone**, **Umbrella**, **Vase**, **Weeping** or **Tiers**. Studio fills the shape with branches you can edit one by one. A trunk you drew stays, and the crown follows its bends. Without a drawn trunk, Studio grows one.

| Control | Result |
| --- | --- |
| **Width**, **Depth** | Set the crown's size from the front and from the side. |
| **Crown start** | Set how much of the trunk stays bare. |
| **Lean** | Push the crown to one side, as wind does. |
| **Branches** | Set how many branches fill the shape, from 8 to 192. |
| **Hang** | Let side shoots fall in strands, as on a weeping willow or a birch. |
| **Tiers** | Set the number of separate pads, as on a cloud-pruned pine. |
| **With leaves**, **Branches only** | Grow the entire crown, or the wood alone. |
| **Vary** | Grow another crown in the same shape. |

![Four drawn trees: a pine in tiers, a windswept oak, an umbrella crown and a bare vase-shaped oak](../images/crown-shapes.webp)

The sliders regrow the crown until you change a branch by hand. After that, choose **Vary** or a shape to start again. **Undo** brings your version back.

To change an automatic crown, select its trunk. Drag a green dot at the side of the dashed outline outwards for longer branches, or up and down to set where the crown starts.

### Use pictures of a tree

A picture works as a stencil. Add one under **Reference image**, then choose **Picture** under **Crown shape**. Studio reads the outline, the bend of the trunk and its thickness, and fills the outline with branches. Gaps between pads of leaves stay open. Limbs you drew before stay where they are, and the new branches grow out of them.

One picture gives the crown its height and width. Add a second picture under **Side**, seen from the right of the tree, to set its depth. Both need a plain or transparent background and the entire tree from the ground up. Photos, drawings and generated pictures all work.

## Choose where a branch starts

**Start new branches on** has two choices. **Nearest wood** starts at the wood closest to you. **Trunk** starts on the trunk even if another limb is in front of it. Use it for the side picture, where the limbs of the front view point towards you.

**Hang** in the brush settings makes the side shoots of a branch fall straight down. The value is their length as a share of the tree height. 8% suits a birch.

## Repeat branches around the stem

Set **Symmetry** before you draw. A dashed preview shows every copy.

| Control | Result |
| --- | --- |
| **Mirror** | Each new branch also grows on the other side of its stem. |
| **Fan out** | Each new branch repeats around its stem. **Branches in the fan** sets 2 to 12 branches, **Spread of the fan** sets the angle from 20° to 360°. |

Copies are linked. When you bend, resize or cut one, the others follow, and so do new branches you draw on them. **Unlink** separates a branch from its copies. To repeat a branch you already have, select it and choose **Mirror** or **Fan out**. Its side branches come along.

## Spray leaves and twigs

Choose **Spray brush** or press **S**, then drag over wood. Small shoots grow where you paint, on the trunk, on drawn branches and on generated ones.

- **Leaves** sprays leafy shoots, **Bare twigs** sprays wood alone. **Erase** removes sprayed shoots and leaves drawn branches in place.
- **Brush size**, **Shoot length** and **Amount** set the brush. **Remove all** clears everything you sprayed.
- For full control over the leaves, grow a crown with **Branches only** and spray the leaves where you want them.

## Control the leaves

Under **All leaves**, set the colour, new growth, colour variation, leaf scale, density, spacing, droop, curl, twist, fold, cupping and autumn. Select a branch to give its leaves another size or colour under its name. **Foliage** in the **Branches** tab sets how many leaves the branch has.

## Shape and colour the bark

| Control | Result |
| --- | --- |
| **Surface**, **Bark scale**, **Bark relief** | Choose the bark of any species and set its size and depth. |
| **Root flare** | Widen the base of the trunk. |
| **Cords**, **Winding**, **Cord count** | Shape old wood into 3 to 9 thick cords and wind them around the trunk. Thin branches stay round. |
| **Foot of the trunk** | Colour the lowest part of the trunk up to **Height**. |
| **Patches** | Colour patches of shed bark. Set their **Amount**, **Size** and **Length**. They run along each limb. |

The foot and the patches are vertex colours. Every mesh export contains them.

## Save and reuse pieces

1. Select a branch with **Shape** and open **Pieces**.
2. **Save branch** keeps the branch with everything that grows on it. **Make card** takes a transparent picture of it from your point of view and makes a flat branch card. **Close-up** zooms in on the branch first.
3. Choose a saved piece, then click wood to place it. Drag to aim. Scroll while you drag to turn it. **Esc** stops.
4. **Size**, **Turn** and **Mirror** change the next copy. **Vary** turns and scales each copy a little differently.
5. For a card, **Use on every twig** replaces all twigs of the tree with it.

Pieces stay in this browser and work on every tree. The project and its exports contain the copies you placed. One tree can hold several different cards.

## Ideas for different trees

| Tree | Steps |
| --- | --- |
| Cloud-pruned pine | Scots Pine, a bent trunk, **Tiers** with 3 to 5 pads. |
| Windswept oak | Draw a leaning trunk, choose **Spreading** and move **Lean** to the same side. |
| Umbrella acacia | Flat-top Acacia, **Umbrella**, a high **Crown start** and few branches. |
| Winter tree | **Vase** with **Branches only**. |
| Regular conifer | Set **Fan out** to 5 branches and 360°, then draw one branch for each level. |
| Weeping willow | Heavy arching limbs, then **Picture** with **Hang** at 65%. |
| Ancient olive | **Cords** 80%, **Winding** 1.4 and small leaves. |
| Pollarded willow | A short trunk, a few short **Bare** branches, then **Leaves** sprayed on their ends. |
| A tree you know | A front and a side picture, then **Picture**. |

## Move a point along an axis

1. Choose **Shape** and click a point on a drawn branch or trunk. A ring marks it. Without a click, the ring is on the tip.
2. Press **G** and move the mouse. No button needs to be held.
3. Press **X**, **Y** or **Z** to follow one axis. A coloured line shows it. **Y** points up. Press the same key again to move freely.
4. Press **Shift** with **X**, **Y** or **Z** to leave that axis out and move on the other two.
5. Type a distance in metres for an exact move, such as `1.5` or `-0.25`. The number runs along the locked axis. With two or three free axes it runs along the first one. **Backspace** removes a digit. With no digits left, the mouse takes over again.
6. Press **Enter** or click to confirm. Press **Esc** or right-click to put everything back.

The top of the view shows the axes and the distance. A move is one step in **Undo**. In **Draw** mode, **G** moves the tip of the selected stroke.

The white base always stays on wood. With an axis or a typed distance, it goes to the closest place on a stem.

To look straight along an axis, click its end on the axes in the top right corner. Click it again to see the opposite side. Narrow windows hide the axes.

## Edit single points

In **Shape**, a pull bends the whole neighbourhood. To move one point and leave the others in place, use control points.

1. Choose **Shape**, click a drawn branch and choose **Edit points**, or press **P**. Studio places 3 to 8 points along the stroke.
2. Drag a point. The other points stay where they are, and the curve between them adapts. **G** moves the ringed point along an axis or by an exact distance.
3. Drag the curve between two points to bend that part. Both points stay.
4. Double-click the curve to add a point, or choose **Add point**. A branch can have up to 12 points. **Delete** removes the selected one.

| Control | Result |
| --- | --- |
| **Automatic** | The curve runs smoothly through the point and picks the direction itself. |
| **Smooth** | Two handles set the direction and the strength of the bend. They stay on one line. |
| **Corner** | Each handle turns on its own, for a kink or a sharp fork. |
| **Lock** or **L** | Keep the point and its handles in place. Locked points are grey. |

Dragging a handle of an automatic point makes it smooth. Scroll while you drag to change the depth. The base stays on its stem. Drag it to move the whole branch.

Points and locks are saved with the project. Choose **Edit points** again to return to free bending. The shape stays, the points go.

In a recipe, a stroke can have `knots` in place of `points`: `{ p: [x, y, z], kind, in, out, lock }`. The first `p` is `[0, 0, 0]`, the attachment. Coordinates are shares of the tree's height, and `in` and `out` are relative to `p`.

## Vines on walls and ceilings

This tool draws branches on wood. For vines on a wall, a ledge or another model, open the Scene Designer and use [Hanging plants](../scenes/hanging-plants.md). You paint where they grow, or let one climb from a click.

## Edit a fork

| Control | Result |
| --- | --- |
| **G** | Move the ringed point with the mouse, along an axis or by an exact distance. |
| **Shape** or **V** | Select a drawn branch on the tree or in the list. Drag the curve to bend it. Pull the green tip to extend or shorten it. |
| White base handle | Drop the selected branch onto another stem to move it and its descendants. Dropping in empty space cancels the move. |
| **Thickness**, **Tip width**, **Side shoots**, **Shoot length**, **Foliage** | Adjust the selected stroke. Choose **New stroke** to set the brush for future strokes. |
| **Mirror**, **Fan out**, **Unlink** | Copy the selected fork around its stem, or separate it from its copies. See [Repeat branches around the stem](#repeat-branches-around-the-stem). |
| **Vary** | Regenerate the selected stroke’s side shoots with another seed while keeping its path. |
| Eye button or **X** | Toggle wood-only inspection. The exported model keeps its leaves. |
| **Delete** | Cut a drawn branch and its descendants. **Ctrl/Cmd+Z** undoes the operation. Add **Shift** to redo. |
| **B** | Return to drawing. Choose another woody preset while drawing a custom trunk to apply its species and scale to the same strokes. |

You can add branches to a generated tree without starting over. The original procedural branches serve as attachment points. **Shape** and **Delete** operate on your strokes. When a procedural fork disappears after a settings change, the attached stroke moves to the closest surviving ancestor. The saved attachment stays available if the fork returns.

Each project supports a trunk, up to 192 drawn branches and up to 600 sprayed shoots. Studio resamples each stroke to at most 32 points and stores attachments relative to their parent. A dense drawing can reach the geometry budget sooner. Reduce **Side shoots** or **Foliage** on long branches if prompted. For large drawings, use a JSON file instead of a share link.

## Draw from code or an agent

Four WebMCP tools use the same functions: `treegen_sketch`, `treegen_draw`, `treegen_reference` and `treegen_card`. See [Draw a tree](../reference/webmcp.md#draw-a-tree). In the library, use `drawTree` and `fillCrown`:

```js
import { createTree, drawTree } from 'threejs-tree-gen'
const branchSketch = drawTree(undefined, [
  { do: 'crown', shape: 'umbrella', branches: 40 },
  { do: 'branch', t: 0.4, points: [[0, 0, 0], [0.08, 0.03, 0], [0.14, 0.09, 0]], mode: 'fan', count: 3 },
])
const tree = createTree({ species: 'English Oak', branchSketch })
```

The crown uses the space colonization method from [Modeling Trees with a Space Colonization Algorithm](https://algorithmicbotany.org/papers/colonization.egwnp2007.html) by Runions, Lane and Prusinkiewicz.
