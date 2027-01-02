Pod::Spec.new do |s|
  s.name           = 'PencilTap'
  s.version        = '1.0.0'
  s.summary        = 'Apple Pencil double-tap for CK APP notes'
  s.description    = 'A view that reports a double-tap on the side of an Apple Pencil.'
  s.license        = 'UNLICENSED'
  s.author         = 'CK APP'
  s.homepage       = 'https://github.com/CKApp-Dev/App'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
end
