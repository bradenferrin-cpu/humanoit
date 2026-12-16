// Static editor capabilities, not package availability. This module is
// intentionally independent of either solver, the DOM and licensed tables.
const panelMap=panels=>Object.freeze(Object.fromEntries(
  Object.entries(panels).map(([panel,tools])=>[panel,Object.freeze(tools)])
))

const engines=Object.freeze({
  epic:panelMap({
    Body:['Params','Sculpt','Blend','Measure'],
    Face:['Shape','Precision','Transform','Sculpt','Blend','Features','Expression','Measure'],
    Eyes:['Iris','Optics','Shape','Motion','Presets'],
    Hair:['Hairstyle','Brows & lashes'],
    Hands:['Shape','Pose','Measure'],
    Feet:['Shape','Pose','Measure'],
    Style:['Skin','Makeup','Materials','Textures','Scene'],
    Clothing:['Outfit','Library'],
    Pose:['Preview','Posture','Motion','Skeleton','Rigging'],
    Dynamics:['Load','Ring','Probe','Material'],
    Animation:['Library','Voice','Contacts','Bake']
  }),
  momentum:panelMap({
    Body:['Params','Blend'],
    Style:['Skin','Scene'],
    Clothing:['Outfit'],
    Pose:['Preview','Skeleton']
  })
})

const unavailable=Object.freeze({})
export const editorPanels=engine=>Object.hasOwn(engines,engine)?engines[engine]:unavailable
export const supportsEditorPanel=(engine,panel)=>Object.hasOwn(editorPanels(engine),panel)
