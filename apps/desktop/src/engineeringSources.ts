import type {VisualEvidence} from "@ls/protocol";

// Source-specific teaching notes. Keep geometry, timing and numerical
// assumptions out of these sources. A citation is never a fetch target.
const references:{subject:RegExp;notes:VisualEvidence[]}[]=[
  {subject:/^bimetal(?:lic)? strips?$/,notes:[
    {source:"University of Iowa · Bimetal strip demonstration · https://instructional-resources.physics.uiowa.edu/4a3010-expansion-contraction-demo-bimetal-strip",
      observation:"A demonstration strip can be made from laminated brass and Invar steel. Draw the bonded interface continuously along the strip."},
    {source:"NYU Physics · Bimetal II · https://physics.nyu.edu/~physlab/Demos/updatedEquipment/thermodynamics/bimetal2.html",
      observation:"During heating the strip bends away from the metal with greater thermal expansion, which lies on the outside of the curve."}]},
  {subject:/^capacitive pressure sensors?$/,notes:[
    {source:"Bi et al. · Capacitive pressure sensor · https://pmc.ncbi.nlm.nih.gov/articles/PMC12234868/",
      observation:"In a non-contact design, pressure moves a flexible upper electrode toward a fixed lower one. The narrowing gap increases capacitance."},
    {source:"Micromachines · Diaphragm sensitivity · https://www.mdpi.com/2072-666X/17/8/941",
      observation:"Show supports at both edges and a substrate beneath the fixed electrode. Sensitivity can vary with load. Avoid assuming a linear response."}]},
  {subject:/^(?:open )?belt drives?$/,notes:[
    {source:"PMEC · Basic Mechanical Engineering · https://pmec.ac.in/wp-content/uploads/2025/04/Basic-Mechanical-Engineering-23ES1006.pdf#page=199",
      observation:"In an open drive the belt spans do not cross. The input and output pulleys turn in the same direction."},
    {source:"UPTTI · Belt and Chain Drives, eq. 9.32 · https://www.uptti.ac.in/classroom-content/data/belt%20rope%20chain%20drives.pdf",
      observation:"For ideal pulleys with no slip or belt creep, both rims travel at the belt speed. The larger pulley makes fewer turns per minute."}]},
  {subject:/^(?:centrifugal|radial flow) pumps?$/,notes:[
    {source:"US DOE · Mechanical Science, vol. 1 · https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1018-93_VOL1.pdf#page=104",
      observation:"In a volute pump the collecting passage grows in area. Water decelerates there and part of its velocity head becomes static pressure head."},
    {source:"KSB · Volute casing · https://www.ksb.com/en-global/centrifugal-pump-lexicon/article/volute-casing-1117650",
      observation:"The volute surrounds the impeller. It gathers liquid leaving the impeller and leads it to the discharge nozzle."}]},
  {subject:/^optical fibers?$/,notes:[
    {source:"Fiber Optic Association · Optical fiber · https://www.foa.org/tech/ref/basic/fiber.html",
      observation:"In a conventional guided fiber the refractive index is higher in the core than in the surrounding cladding."},
    {source:"Corning · Optical fiber glossary · https://www.corning.com/optical-communications/worldwide/en/home/products/fiber/optical-fiber-resource-center/glossary-of-terms.html",
      observation:"A narrow inner glass core runs along the fiber axis and carries the optical signal inside the cladding."}]},
  {subject:/^(?:centrifugal|radial flow) compressors?$/,notes:[
    {source:"NASA Glenn · Centrifugal compressors · https://www.grc.nasa.gov/www/K-12/BGP/centrf.html",
      observation:"The rotating compressor does work on the gas, turning the flow from axial to outward radial motion."}]},
  {subject:/^(?:external |spur )?gears?(?: pair)?$/,notes:[
    {source:"KHK · Gear speed ratio · https://khkgears.net/new/gear_knowledge/gear-nomenclature/speed-ratio.html",
      observation:"For two externally meshing spur gears, the shafts turn in opposite directions. The wheel with more teeth rotates more slowly."},
    {source:"NASA · Gears and fractions · https://assets.science.nasa.gov/content/dam/science/hpd/heat/space-math/9Page14.pdf",
      observation:"A gear train can change rotational speed by changing the relative tooth counts of the driving and driven wheels."}]}
];

export function engineeringSources(term:string){
  const key=term.toLowerCase().replace(/-/g," ").replace(/\bfibre(s?)\b/g,"fiber$1");
  return references.find(group=>group.subject.test(key))?.notes??[];
}
