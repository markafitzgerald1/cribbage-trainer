import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./react-D_lY8FQD.js";import{n,t as r}from"./CardBack-DW-NOrdZ.js";var i,a,o,s,c,l,u,d,f,p,m;function h(){return(h=e((()=>{n(),i=t(),{expect:a,within:o}=__STORYBOOK_MODULE_TEST__,s=`1.65rem`,c=`4.5rem`,l=e=>{if(e===null)throw Error(`Expected CardBack SVG`);let{height:t,width:n}=e.getBoundingClientRect();return{isFiveBySeven:Math.abs(n/t-5/7)<.05,viewBox:e.getAttribute(`viewBox`)}},u={args:{label:null},component:r,decorators:[(e,t)=>i.createElement(`div`,{style:{backgroundColor:`#14361b`,display:`inline-flex`,fontSize:Reflect.get(t.parameters,`fontSize`)??c,padding:`1rem`}},i.createElement(e))],parameters:{fontSize:c,layout:`centered`},tags:[`autodocs`],title:`CardBack`},d={parameters:{fontSize:s},play:async({canvasElement:e})=>{let t=e.querySelector(`svg`);await a(l(t)).toStrictEqual({isFiveBySeven:!0,viewBox:`0 0 50 70`}),await a(t).toHaveAttribute(`aria-hidden`,`true`),await a(o(e).queryByRole(`img`)).toBeNull()}},f={play:async({canvasElement:e})=>{await a(l(e.querySelector(`svg`))).toStrictEqual({isFiveBySeven:!0,viewBox:`0 0 50 70`})}},p={args:{label:`Bot face-down card`},play:async({canvasElement:e})=>{let t=o(e).getByRole(`img`,{name:`Bot face-down card`});await a(l(t)).toStrictEqual({isFiveBySeven:!0,viewBox:`0 0 50 70`}),await a(t).not.toHaveAttribute(`aria-hidden`)}},m=[`DeckSize`,`HandSize`,`WithAccessibleLabel`],d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  parameters: {
    fontSize: DECK_FONT_SIZE
  },
  play: async ({
    canvasElement
  }) => {
    const svg = canvasElement.querySelector("svg");
    await expect(cardShape(svg)).toStrictEqual({
      isFiveBySeven: true,
      viewBox: "0 0 50 70"
    });
    await expect(svg).toHaveAttribute("aria-hidden", "true");
    await expect(within(canvasElement).queryByRole("img")).toBeNull();
  }
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }) => {
    await expect(cardShape(canvasElement.querySelector("svg"))).toStrictEqual({
      isFiveBySeven: true,
      viewBox: "0 0 50 70"
    });
  }
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    label: "Bot face-down card"
  },
  play: async ({
    canvasElement
  }) => {
    const image = within(canvasElement).getByRole("img", {
      name: "Bot face-down card"
    });
    await expect(cardShape(image as unknown as SVGSVGElement)).toStrictEqual({
      isFiveBySeven: true,
      viewBox: "0 0 50 70"
    });
    await expect(image).not.toHaveAttribute("aria-hidden");
  }
}`,...p.parameters?.docs?.source}}}})))()}h();export{d as DeckSize,f as HandSize,p as WithAccessibleLabel,m as __namedExportsOrder,u as default};