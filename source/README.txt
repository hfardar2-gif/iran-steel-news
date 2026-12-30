AKA XII | Iran Steel News - frontend 0.9 preview
Local preview: run python -m http.server 8000 --directory public
Open http://localhost:8000/?demo=1
Production: Netlify CLI, link existing site, then netlify deploy --prod.
Do not upload only public folder: server-side function required.
No dependencies or external browser assets. News API only returns latest 100 published articles. Image rendering and admin are not implemented. Demo JSON is fictional and only loaded in explicit demo mode or file protocol (file fetch may be blocked by browser). No production deployment performed.
