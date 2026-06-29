const fs = require('fs');
const path = require('path');
const dir = './src';

function walk(d) {
  fs.readdirSync(d).forEach(f => {
    const full = path.join(d, f);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (full.endsWith('.jsx')) {
      let content = fs.readFileSync(full, 'utf8');
    
      content = content.replace(/text-gray-100/g, 'text-gray-900');
      content = content.replace(/text-gray-200/g, 'text-gray-800');
      content = content.replace(/text-gray-300/g, 'text-gray-700');
      content = content.replace(/text-gray-400/g, 'text-gray-600');
      content = content.replace(/text-white/g, 'text-gray-900'); 
      
      content = content.replace(/AI Driver Fatigue System/g, 'Driver Safety Dashboard');
      content = content.replace(/System AI/g, 'Safety Assistant');
      content = content.replace(/AI Active/g, 'System Active');
      content = content.replace(/Start Camera AI/g, 'Start Camera');
      
      fs.writeFileSync(full, content);
    }
  });
}
walk(dir);
console.log('Done');
