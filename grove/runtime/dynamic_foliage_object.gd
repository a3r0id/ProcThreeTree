extends Node3D
class_name DynamicFoliageObject

## Static foliage. Grove supplies LOD0/1/2 and Impostor as direct children.
## A hand-built prop may instead use ordinary mesh children and impostor_scene.
@export_category("Rendering")
@export var lod1_distance := 20.0
@export var lod2_distance := 60.0
@export var max_render_distance := 850.0
@export var margin := 3.0
@export_category("Impostor")
@export var min_impostor_distance := 125.0
@export var impostor_scene: PackedScene
@export_category("Grove")
@export var tree_height: float
@export var studio_wind := Vector2.RIGHT:
	set(value):
		studio_wind = value
		if is_node_ready() and not wind_area:
			_apply_wind(value)
@export var wind_area: Area3D:
	set(value):
		wind_area = value
		if is_node_ready():
			set_process(is_instance_valid(value))
			_update_wind()

var _parts: Array[MeshInstance3D] = []
var _last_flow := Vector2(INF, INF)

func _ready() -> void:
	var card := get_node_or_null("Impostor")
	if not card and impostor_scene:
		card = impostor_scene.instantiate()
		card.name = "Impostor"
		add_child(card)
	var groups: Array[Node] = []
	var starts: Array[float] = [0.0]
	for i in 3:
		var group := get_node_or_null("LOD%d" % i)
		if group:
			if groups.size() > 0:
				starts.append(lod1_distance if i == 1 else lod2_distance)
			groups.append(group)
	if groups.is_empty():
		groups.append(self)
	if card:
		groups.append(card)
		starts.append(min_impostor_distance)
	starts.append(max_render_distance)
	var bounds := AABB()
	var meshes: Array[MeshInstance3D] = []
	var inverse := global_transform.affine_inverse()
	for i in groups.size():
		var group := groups[i]
		if group != self:
			group.visible = true
		for part in _meshes(group):
			if group == self and card and (part == card or card.is_ancestor_of(part)):
				continue
			part.visibility_range_begin = starts[i]
			part.visibility_range_end = starts[i + 1]
			part.visibility_range_begin_margin = margin if i > 0 else 0.0
			part.visibility_range_end_margin = margin
			part.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
			if group == card or group.name == &"LOD2":
				part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var box: AABB = (inverse * part.global_transform) * part.get_aabb()
			bounds = box if meshes.is_empty() else bounds.merge(box)
			meshes.append(part)
			if tree_height > 0.0:
				_parts.append(part)
	# The renderer measures distance to each AABB center. Align bark, leaves
	# and the rotating card so all switch on the same frame.
	if tree_height > 0.0:
		var extent := maxf(maxf(absf(bounds.position.x), absf(bounds.end.x)),
			maxf(absf(bounds.position.z), absf(bounds.end.z))) + 0.65
		bounds.position.x = -extent
		bounds.position.z = -extent
		bounds.size.x = extent * 2.0
		bounds.size.z = extent * 2.0
	for part in meshes:
		part.custom_aabb = (part.global_transform.affine_inverse() * global_transform) * bounds
	set_process(is_instance_valid(wind_area))
	_update_wind()

func _meshes(group: Node) -> Array[Node]:
	var nodes := group.find_children("*", "MeshInstance3D", true, false)
	if group is MeshInstance3D:
		nodes.append(group)
	return nodes

func _process(_delta: float) -> void:
	_update_wind()

func _update_wind() -> void:
	if not is_instance_valid(wind_area):
		set_process(false)
		_apply_wind(studio_wind)
		return
	var source := wind_area.get_node_or_null(wind_area.wind_source_path) as Node3D
	if not source:
		source = wind_area
	var dir := -source.global_basis.z.normalized()
	var distance := maxf(1.0, global_position.distance_to(source.global_position))
	_apply_wind(Vector2(dir.x, dir.z) * wind_area.wind_force_magnitude / pow(distance, wind_area.wind_attenuation_factor))

func _apply_wind(flow: Vector2) -> void:
	if flow == _last_flow:
		return
	_last_flow = flow
	for part in _parts:
		part.set_instance_shader_parameter("flow", flow)
