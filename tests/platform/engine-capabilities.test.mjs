import assert from 'node:assert/strict'
import test from 'node:test'
import {editorPanels,supportsEditorPanel} from '../../src/app/engine-capabilities.js'
import {sections} from '../../src/app/frame.js'
import {runEditorCommand} from '../../src/automation/editor.js'

// Characterize the current editor, rather than promise that every operation
// within a visible panel already works with every possible body or package.
const expected={
  epic:{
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
  },
  momentum:{
    Body:['Params','Blend'],
    Style:['Skin','Scene'],
    Clothing:['Outfit'],
    Pose:['Preview','Skeleton']
  }
}

test('both engine panel and subpanel contracts retain their current availability and ordering',()=>{
  for(const [engine,panels] of Object.entries(expected)){
    assert.deepEqual(editorPanels(engine),panels)
    for(const panel of Object.keys(expected.epic)){
      assert.equal(supportsEditorPanel(engine,panel),Object.hasOwn(panels,panel))
    }
  }
})

test('capabilities cannot be mutated and unknown names do not inherit support',()=>{
  assert.throws(()=>editorPanels('epic').Extra=['Params'],TypeError)
  assert.throws(()=>editorPanels('momentum').Body.push('Sculpt'),TypeError)
  for(const engine of ['missing','constructor','__proto__',undefined]){
    assert.deepEqual(editorPanels(engine),{})
    assert.equal(supportsEditorPanel(engine,'Body'),false)
  }
  for(const panel of ['constructor','__proto__','Presets','missing']){
    assert.equal(supportsEditorPanel('epic',panel),false)
  }
})

// Minimal DOM surface for exercising the actual navigation builder under
// Node; the test does not simulate a render or load character data.
function element(){
  const attributes=new Map()
  return {
    dataset:{},children:[],disabled:false,
    append(...children){this.children.push(...children)},
    appendChild(child){this.append(child)},
    replaceChildren(...children){this.children=children},
    setAttribute(key,value){attributes.set(key,String(value))},
    getAttribute(key){return attributes.get(key)??null}
  }
}
function withDocument(t,document){
  const prior=globalThis.document
  globalThis.document=document
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior})
}

test('desktop editor navigation and its loading frame use the same supported panels',t=>{
  withDocument(t,{createElement:element,createElementNS:element})
  const nav=element(),selections=[]
  for(const [engine,panels] of Object.entries(expected)){
    sections(nav,engine,panel=>selections.push(panel))
    assert.deepEqual(nav.children.map(button=>button.dataset.id),['Presets',...Object.keys(panels)])
    assert.ok(nav.children.every(button=>!button.disabled))
    nav.children[1].onclick()
    assert.equal(selections.at(-1),'Body')
    sections(nav,engine)
    assert.deepEqual(nav.children.map(button=>button.dataset.id),['Presets',...Object.keys(panels)])
    assert.ok(nav.children.every(button=>button.disabled))
    assert.equal(nav.children[1].getAttribute('aria-pressed'),'true')
  }
})

test('automation keeps Momentum hair inaccessible while shared panels remain usable',t=>{
  withDocument(t,{querySelector:()=>null})
  const selections=[]
  const ctx={
    s:{engine:'momentum',look:{hair:'studio',hairColor:'#ff0011'}},
    tab:'Body',
    switchTab(panel){selections.push(panel);this.tab=panel},
    edit(){assert.fail('unsupported hair color must not edit the character')}
  }
  const command=(name,args)=>runEditorCommand(ctx,'control',name,args)
  assert.equal(command('humanoit_inspect',{}).hairColor,null)
  assert.throws(()=>command('humanoit_open_panel',{panel:'Hair'}),/Hair is unavailable/)
  assert.throws(()=>command('humanoit_set_hair_color',{color:'#123456'}),/Apply a hairstyle/)
  assert.deepEqual(selections,[])
  assert.equal(command('humanoit_open_panel',{panel:'Clothing'}).panel,'Clothing')
  assert.equal(command('humanoit_open_panel',{panel:'Body'}).panel,'Body')
  ctx.s.engine='epic'
  assert.equal(command('humanoit_open_panel',{panel:'Hair'}).panel,'Hair')
  assert.equal(command('humanoit_inspect',{}).hairColor,'#ff0011')
  // The protocol still restricts commands to its existing panel enum.
  assert.throws(()=>command('humanoit_open_panel',{panel:'Face'}),/Invalid editor arguments/)
})
