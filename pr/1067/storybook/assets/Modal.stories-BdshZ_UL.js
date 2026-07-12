import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{t as n}from"./jsx-runtime-MKhVqBIO.js";import{n as r,t as i}from"./Modal-DTCTasGI.js";import{n as a,t as o}from"./PrivacyPolicy-DSjMnNlq.js";var s,c,l,u,d,f,p,m,h,g,_,v;function y(){return(y=e((()=>{r(),a(),s=t(),c=n(),{expect:l,fireEvent:u,userEvent:d}=__STORYBOOK_MODULE_TEST__,f={component:i,parameters:{layout:`fullscreen`},tags:[`autodocs`],title:`Modal`},p={args:{children:(0,c.jsx)(`p`,{children:`Sample modal content.`}),label:`Sample`,onClose:()=>null,show:!0},decorators:[e=>(0,c.jsx)(`div`,{style:{minHeight:`300px`,position:`relative`},children:(0,c.jsx)(e,{})})]},m={children:(0,c.jsx)(o,{}),label:`Privacy policy`,onClose:()=>null,show:!0},h={args:m,play:async({canvasElement:e})=>{await l(e).toHaveTextContent(`Privacy Policy for Cribbage Trainer`)}},g={args:m,play:async({canvas:e})=>{await l(e.getByRole(`dialog`)).toHaveFocus(),await d.tab({shift:!0}),await l(e.getAllByRole(`link`).at(-1)).toHaveFocus(),await d.tab(),await l(e.getByRole(`button`,{name:`Close modal`})).toHaveFocus()}},_={args:m,play:async({canvasElement:e})=>{let t=e.querySelector(`button`);await u.click(t),await l(e).not.toHaveTextContent(`Privacy Policy for Cribbage Trainer`)},render:()=>{let[e,t]=(0,s.useState)(!0);return(0,c.jsx)(i,{label:`Privacy policy`,onClose:()=>t(!1),show:e,children:(0,c.jsx)(o,{})})}},v=[`Default`,`ShownPrivacyPolicy`,`KeyboardStaysInside`,`ClosedPrivacyPolicy`],p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    children: <p>Sample modal content.</p>,
    label: "Sample",
    onClose: () => null,
    show: true
  },
  decorators: [Story => <div style={{
    minHeight: "300px",
    position: "relative"
  }}>
        <Story />
      </div>]
}`,...p.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: privacyPolicyArgs,
  play: async ({
    canvasElement
  }) => {
    await expect(canvasElement).toHaveTextContent("Privacy Policy for Cribbage Trainer");
  }
}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: privacyPolicyArgs,
  play: async ({
    canvas
  }) => {
    await expect(canvas.getByRole("dialog")).toHaveFocus();
    await userEvent.tab({
      shift: true
    });
    await expect(canvas.getAllByRole("link").at(-1)).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", {
      name: "Close modal"
    })).toHaveFocus();
  }
}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: privacyPolicyArgs,
  play: async ({
    canvasElement
  }) => {
    const closeButton = canvasElement.querySelector("button");
    await fireEvent.click(closeButton!);
    await expect(canvasElement).not.toHaveTextContent("Privacy Policy for Cribbage Trainer");
  },
  render: () => {
    const [show, setShow] = useState(true);
    return <Modal label="Privacy policy" onClose={() => setShow(false)} show={show}>
        <PrivacyPolicyNode />
      </Modal>;
  }
}`,..._.parameters?.docs?.source}}}})))()}y();export{_ as ClosedPrivacyPolicy,p as Default,g as KeyboardStaysInside,h as ShownPrivacyPolicy,v as __namedExportsOrder,f as default};