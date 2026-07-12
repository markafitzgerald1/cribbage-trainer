import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{a as t,t as n}from"./recordedHistory-BgtK0o4N.js";import{t as r}from"./dist-CMShwyCI.js";import{n as i,t as a}from"./LiveRegions--_Xx1vxb.js";var o,s,c,l,u,d;function f(){return(f=e((()=>{r(),t(),i(),{expect:o,within:s}=__STORYBOOK_MODULE_TEST__,c={component:a},l={args:{alertText:`The analysis failed to load. Retry is available.`,isHistoryUnsaved:!1,statusText:``},play:async({args:e,canvasElement:t})=>{await o(s(t).getByRole(`alert`)).toHaveTextContent(e.alertText)}},u={args:{alertText:``,isHistoryUnsaved:!0,statusText:``},play:async({canvas:e})=>{await o(await e.findByText(n)).toBeInTheDocument()}},d=[`LoadFailed`,`HistoryNotSaved`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    alertText: "The analysis failed to load. Retry is available.",
    isHistoryUnsaved: false,
    statusText: ""
  },
  play: async ({
    args,
    canvasElement
  }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent(args.alertText);
  }
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    alertText: "",
    isHistoryUnsaved: true,
    statusText: ""
  },
  play: async ({
    canvas
  }) => {
    await expect(await canvas.findByText(HISTORY_UNSAVED_NOTICE)).toBeInTheDocument();
  }
}`,...u.parameters?.docs?.source}}}})))()}f();export{u as HistoryNotSaved,l as LoadFailed,d as __namedExportsOrder,c as default};