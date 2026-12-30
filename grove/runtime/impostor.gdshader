shader_type spatial;
render_mode cull_disabled, specular_disabled;

// Grove stores bottom-up, premultiplied square-root albedo in a 4x4 ring.
uniform sampler2D atlas : filter_linear_mipmap, repeat_disable;
uniform float sway = 0.04;
instance uniform vec2 flow;

void vertex() {
	vec3 up = normalize(MODEL_MATRIX[1].xyz);
	vec3 eye = CAMERA_POSITION_WORLD - MODEL_MATRIX[3].xyz;
	vec2 local = vec2(dot(eye, normalize(MODEL_MATRIX[0].xyz)),
		dot(eye, normalize(MODEL_MATRIX[2].xyz)));
	float angle = atan(local.x, local.y + 0.00001);
	float frame = mod(floor(angle * 16.0 / TAU + 0.5), 16.0);
	vec2 cell = vec2(mod(frame, 4.0), floor(frame / 4.0));
	UV = (cell + vec2(UV.x, 1.0 - UV.y)) * 0.25;
	vec3 right = normalize(cross(up, eye) + 0.00001 * MODEL_MATRIX[0].xyz);
	vec3 facing = cross(right, up);
	VERTEX.x += sway * dot(flow, right.xz) * sin(TIME * 1.72 + dot(MODEL_MATRIX[3].xz, vec2(0.35, 0.22))) * max(VERTEX.y, 0.0) * 0.2;
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(vec4(right * length(MODEL_MATRIX[0].xyz), 0.0),
		MODEL_MATRIX[1], vec4(facing, 0.0), MODEL_MATRIX[3]);
	NORMAL = vec3(0.0, 0.8, 0.6);
}

void fragment() {
	vec4 sample_color = texture(atlas, UV);
	if (sample_color.a < 0.32) discard;
	vec3 pigment = sample_color.rgb / sample_color.a;
	ALBEDO = OUTPUT_IS_SRGB ? pigment : pigment * pigment;
	ROUGHNESS = 1.0;
	BACKLIGHT = ALBEDO * 0.2;
}
