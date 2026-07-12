import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./dist-DRp0ur2V.js";import{n,t as r}from"./LiveRegions-CUqIdRwP.js";var i,a,o,s,c;function l(){return(l=e((()=>{t(),n(),{expect:i,within:a}=__STORYBOOK_MODULE_TEST__,o={component:r},s={args:{alertText:`The analysis failed to load. Retry is available.`,statusText:``},play:async({args:e,canvasElement:t})=>{await i(a(t).getByRole(`alert`)).toHaveTextContent(e.alertText)}},c=[`LoadFailed`],s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    alertText: "The analysis failed to load. Retry is available.",
    statusText: ""
  },
  play: async ({
    args,
    canvasElement
  }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent(args.alertText);
  }
}`,...s.parameters?.docs?.source}}}})))()}l();export{s as LoadFailed,c as __namedExportsOrder,o as default};