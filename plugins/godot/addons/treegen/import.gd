@tool
extends EditorImportPlugin

const SHADER := preload("foliage.gdshader")
const DRIVER := preload("tree.gd")

func _get_importer_name(): return "treegen.scene"
func _get_visible_name(): return "TreeGen Studio"
func _get_recognized_extensions(): return ["treegen"]
func _get_save_extension(): return "scn"
func _get_resource_type(): return "PackedScene"
func _get_preset_count(): return 1
func _get_preset_name(_preset): return "Default"
func _get_import_options(_path, _preset): return []
func _get_option_visibility(_path, _option, _options): return true
func _get_import_order(): return 0
func _get_priority(): return 1.0

func _import(path, save_path, _options, _platform_variants, _gen_files):
	var tree := read_tree(path)
	if tree == null: return ERR_FILE_CORRUPT
	var scene := PackedScene.new()
	var result := scene.pack(tree)
	tree.free()
	if result != OK: return result
	return ResourceSaver.save(scene,save_path+".scn",ResourceSaver.FLAG_COMPRESS)

# The file holds 32-bit numbers. Vectors hold 64-bit ones in a double precision build of Godot.
func _vectors(bytes: PackedByteArray) -> PackedByteArray:
	if PackedVector3Array([Vector3.ZERO]).to_byte_array().size() == 12: return bytes
	return PackedFloat64Array(Array(bytes.to_float32_array())).to_byte_array()

func _mesh(f: FileAccess, n: int, count: int) -> ArrayMesh:
	if n < 3 or n > 4000000 or count < 3 or count > 18000000 or count%3 != 0: return null
	if f.get_length()-f.get_position() < 48*n+4*count: return null
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = _vectors(f.get_buffer(12*n)).to_vector3_array()
	arrays[Mesh.ARRAY_NORMAL] = _vectors(f.get_buffer(12*n)).to_vector3_array()
	var colors := f.get_buffer(12*n).to_float32_array()
	var tint := PackedColorArray()
	tint.resize(n)
	for j in n:
		tint[j] = Color(colors[3*j],colors[3*j+1],colors[3*j+2])
	arrays[Mesh.ARRAY_COLOR] = tint
	arrays[Mesh.ARRAY_TEX_UV] = _vectors(f.get_buffer(8*n)).to_vector2_array()
	var wind := f.get_buffer(4*n)
	var faces := f.get_buffer(4*count).to_int32_array()
	for j in range(0, count, 3):
		if mini(faces[j],mini(faces[j+1],faces[j+2])) < 0 or maxi(faces[j],maxi(faces[j+1],faces[j+2])) >= n: return null
		var v := faces[j+1]
		faces[j+1] = faces[j+2]
		faces[j+2] = v
	arrays[Mesh.ARRAY_INDEX] = faces
	var st := SurfaceTool.new()
	st.create_from_arrays(arrays, Mesh.PRIMITIVE_TRIANGLES)
	st.generate_tangents()
	arrays[Mesh.ARRAY_TANGENT] = st.commit_to_arrays()[Mesh.ARRAY_TANGENT]
	arrays[Mesh.ARRAY_CUSTOM0] = wind
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},Mesh.ARRAY_CUSTOM_RGBA8_UNORM << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	return mesh

func _point(a: Array) -> Vector3:
	return Vector3(a[0],a[1],a[2])

func read_tree(path: String) -> Node3D:
	var f := FileAccess.open(path, FileAccess.READ)
	if not f or f.get_32()!=0x31454754: return null
	var size := f.get_32()
	if size>1048576 or size<2: return null
	var h = JSON.parse_string(f.get_buffer(size).get_string_from_utf8())
	if not h is Dictionary or not h.has_all(["levels","wind","materials","capsules","height","recipe"]): return null
	if h.levels.is_empty() or h.levels.size()>6 or h.materials.size()>3 or h.capsules.size()>64: return null
	var w: Dictionary = h.wind
	var mats := {}
	for m in h.materials:
		var mat := ShaderMaterial.new()
		mat.shader = SHADER
		mat.resource_name = m.name
		if m.maps.size()!=3: return null
		for j in 3:
			var width := int(m.maps[j].width)
			var height := int(m.maps[j].height)
			if width<=0 or height<=0 or width>4096 or height>4096: return null
			var pixels := f.get_buffer(width*height*4)
			if pixels.size()!=width*height*4: return null
			var image := Image.create_from_data(width,height,false,Image.FORMAT_RGBA8,pixels)
			image.generate_mipmaps(j==1)
			mat.set_shader_parameter(["albedo_map","normal_map","orm_map"][j],ImageTexture.create_from_image(image))
		mat.set_shader_parameter("leaf",m.name=="leaf")
		var graph = h.recipe.get("shader")
		if graph is Dictionary and graph.get("output") is Dictionary:
			mat.set_shader_parameter("graph_unlit", graph.output.get("unlit",false) == true)
		mat.set_shader_parameter("opacity",m.opacity)
		var under := Color.from_string(h.recipe.get("underside", "#ffffff"),Color.WHITE).srgb_to_linear()
		mat.set_shader_parameter("underside",Vector4(under.r,under.g,under.b,h.recipe.get("undersideMix",0.)))
		mat.set_shader_parameter("transmission",h.recipe.get("transmission",1.))
		mat.set_shader_parameter("tree_height",h.height)
		mat.set_shader_parameter("motion",Vector4(0. if w.rigid else w.strength,w.speed,w.flutter,w.flutterHz))
		mats[m.name] = mat
	var grove: bool = h.has("groveRing")
	if grove and h.levels.size() != 3: return null
	var root: Node3D = load("res://src/dynamic_foliage_object.gd").new() if grove else DRIVER.new()
	root.name = "TreeGen"
	root.set_meta("recipe", h.recipe)
	root.tree_height = h.height
	root.studio_wind = Vector2.from_angle(deg_to_rad(w.direction))
	var cutoffs := PackedFloat32Array()
	for i in h.levels.size():
		var level: Dictionary = h.levels[i]
		if i>0: cutoffs.append(level.below)
		var group := Node3D.new()
		group.name = "LOD%d" % i
		group.visible = i==0
		root.add_child(group)
		group.owner = root
		for part in level.parts:
			var mesh := _mesh(f,int(part.n),int(part.i))
			if not mesh or not mats.has(part.name):
				root.free()
				return null
			var inst := MeshInstance3D.new()
			inst.mesh = mesh
			inst.name = part.name
			inst.extra_cull_margin = .65
			inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
			var material: ShaderMaterial = mats[part.name]
			if grove and i == 2:
				material = material.duplicate()
				var motion: Vector4 = material.get_shader_parameter("motion")
				motion.z = 0.0
				material.set_shader_parameter("motion", motion)
				inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mesh.surface_set_material(0,material)
			group.add_child(inst)
			inst.owner = root
	if grove:
		var ring = h.groveRing
		if not ring is Dictionary or not ring.has_all(["radius","centerY"]) or f.get_length()-f.get_position() != 512*512*4:
			root.free()
			return null
		var image := Image.create_from_data(512,512,false,Image.FORMAT_RGBA8,f.get_buffer(512*512*4))
		image.generate_mipmaps()
		var mat := ShaderMaterial.new()
		mat.shader = load("res://addons/treegen/impostor.gdshader")
		mat.set_shader_parameter("atlas", ImageTexture.create_from_image(image))
		mat.set_shader_parameter("sway", 0.0 if w.rigid else w.strength * 0.05)
		var quad := QuadMesh.new()
		quad.size = Vector2.ONE * float(ring.radius) * 2.0
		quad.material = mat
		var card := MeshInstance3D.new()
		card.name = "Impostor"
		card.visible = false
		card.mesh = quad
		card.position.y = ring.centerY
		card.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(card)
		card.owner = root
	else:
		root.thresholds = cutoffs
	if not h.capsules.is_empty():
		var body := StaticBody3D.new()
		body.name = "Collision"
		root.add_child(body)
		body.owner = root
		for c in h.capsules:
			var a := _point(c.start)
			var b := _point(c.end)
			var node := CollisionShape3D.new()
			var shape := CapsuleShape3D.new()
			shape.radius = c.radius
			shape.height = a.distance_to(b)+2*c.radius
			node.position = (a+b)*.5
			node.quaternion = Quaternion(Vector3.UP,(b-a).normalized())
			node.shape = shape
			body.add_child(node)
			node.owner = root
	if f.get_position()!=f.get_length():
		root.free()
		return null
	return root
