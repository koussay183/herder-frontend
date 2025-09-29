const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const port = process.env.PORT || 8000;

// Dynamic import for node-fetch (ES modules)
let fetch;
(async () => {
    fetch = (await import('node-fetch')).default;
})();

// Serve static files from React build (excluding index.html)
app.use(express.static(path.join(__dirname, 'build'), {
    index: false // Don't serve index.html automatically
}));

// Check if request is from search engine crawler
function isBot(userAgent) {
    if (!userAgent) return false;
    const bots = ['googlebot', 'bingbot', 'slurp', 'duckduckbot', 'baiduspider', 'yandexbot', 'facebookexternalhit', 'twitterbot', 'whatsapp', 'telegram'];
    return bots.some(bot => userAgent.toLowerCase().includes(bot));
}

// Function to get default meta tags
function getDefaultMetaTags() {
    return {
        title: 'Yasmine for Working Abroad - Formation Linguistique & Emploi International',
        description: 'Maîtrisez de nouvelles langues avec nos experts certifiés et décrochez l\'emploi de vos rêves dans le monde entier. Formation linguistique professionnelle et accompagnement pour travailler à l\'étranger.',
        keywords: 'formation linguistique, cours langues, emploi étranger, travailler international, Yasmine formation, apprentissage langues'
    };
}

// Function to inject meta tags into HTML
function injectMetaTags(html, metaTags, extraMeta = '') {
    // Remove existing meta tags that we want to replace
    html = html.replace(/<meta name="description"[^>]*>/g, '');
    html = html.replace(/<meta name="keywords"[^>]*>/g, '');
    html = html.replace(/<meta name="robots"[^>]*>/g, '');
    html = html.replace(/<link rel="canonical"[^>]*>/g, '');
    html = html.replace(/<meta property="og:[^"]*"[^>]*>/g, '');
    html = html.replace(/<meta name="twitter:[^"]*"[^>]*>/g, '');

    let headContent = '';

    // Add canonical if provided
    if (metaTags.canonical) {
        headContent += `\n    <link rel="canonical" href="${metaTags.canonical}">`;
    }

    // Add description
    headContent += `\n    <meta name="description" content="${metaTags.description}">`;

    // Add keywords
    headContent += `\n    <meta name="keywords" content="${metaTags.keywords}">`;

    // Add robots
    headContent += `\n    <meta name="robots" content="index, follow">`;

    // Add extra meta
    if (extraMeta) {
        headContent += extraMeta;
    }

    // Replace the entire head section
    html = html.replace(/<head>(.*?)<\/head>/s, (match, headInner) => {
        return `<head>${headContent}\n${headInner}</head>`;
    });

    // Replace title separately
    html = html.replace(/<title>.*?<\/title>/, `<title>${metaTags.title}</title>`);

    return html;
}

// Function to generate Open Graph and Twitter meta tags
function generateSocialMeta(title, description, image, url) {
    return `
    <meta property="og:type" content="website">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${image || '/logo192.png'}">
    <meta property="og:url" content="${url}">
    <meta property="og:site_name" content="Yasmine for Working Abroad">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${image || '/logo192.png'}">`;
}

// EXAMPLE: Dynamic route with API data (replace with your actual routes)
app.get('/example/:id', async (req, res, next) => {
    // Only handle for bots/crawlers
    if (!isBot(req.get('User-Agent'))) {
        return next(); // Let React handle it for regular users
    }

    try {
        const itemId = req.params.id;
        
        // EXAMPLE: Replace this with your actual API call
        // const response = await fetch(`https://your-api.com/items/${itemId}`);
        // const data = await response.json();
        
        // Mock data for example - replace with your API response
        const data = {
            title: `Example Item ${itemId}`,
            description: `This is the description for item ${itemId}`,
            image: '/example-image.jpg'
        };

        const metaTags = {
            title: `${data.title} - React App`,
            description: data.description || `Learn more about ${data.title}`,
            keywords: `${data.title}, example, react app`
        };

        const currentUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
        const socialMeta = generateSocialMeta(
            metaTags.title, 
            metaTags.description, 
            data.image, 
            currentUrl
        );

        const indexPath = path.join(__dirname, 'build', 'index.html');
        let html = fs.readFileSync(indexPath, 'utf8');
        html = injectMetaTags(html, metaTags, socialMeta);

        res.send(html);
    } catch (error) {
        console.error('Error in example route:', error);
        next(); // Fallback to default handling
    }
});

// Job Details SEO Route
app.get('/job-offers/:id', async (req, res, next) => {
    try {
        const jobId = req.params.id;
        const backendUrl = process.env.REACT_APP_API_BASE_URL || process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

        // Fetch job data from backend
        const response = await fetch(`${backendUrl}/jobs/${jobId}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch job: ${response.status}`);
        }

        const jobData = await response.json();

        const currentUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

        // Generate SEO meta tags
        const title = `${jobData?.data?.title} - Offre d'emploi | Yasmine for Working Abroad`;
        
        // Handle description object
        let descriptionText = '';
        if (jobData?.data?.description) {
            const desc = jobData.data.description;
            if (typeof desc === 'string') {
                descriptionText = desc;
            } else if (desc.summary) {
                descriptionText = desc.summary;
                if (desc.requirements) {
                    descriptionText += ' ' + desc.requirements.substring(0, 100);
                }
            }
        }
        
        const description = descriptionText ?
            descriptionText.substring(0, 160).replace(/\n/g, ' ') :
            `Postulez pour ${jobData?.data?.title} à ${jobData?.data?.city || jobData?.data?.country}. Formation linguistique et accompagnement pour travailler à l'étranger.`;

        // Ensure description is at least 50 characters
        const minDescLength = 50;
        let finalDescription = description;
        if (finalDescription.length < minDescLength) {
            finalDescription = `${finalDescription} Découvrez nos formations linguistiques pour réussir votre carrière internationale.`;
        }

        const keywords = `emploi ${jobData?.data?.title}, ${jobData?.data?.city || jobData?.data?.country}, travail étranger, ${jobData?.data?.category || 'emploi'}, Yasmine formation`;

        const metaTags = {
            title: title,
            description: finalDescription,
            keywords: keywords,
            canonical: currentUrl
        };

        const image = jobData?.data?.image || '/logo192.png';
        const socialMeta = generateSocialMeta(title, finalDescription, image, currentUrl);

        const indexPath = path.join(__dirname, 'build', 'index.html');
        let html = fs.readFileSync(indexPath, 'utf8');
        html = injectMetaTags(html, metaTags, socialMeta);

        res.send(html);
    } catch (error) {
        console.error('Error in job details SEO route:', error);
        next(); // Fallback to default handling
    }
});

// Language Details SEO Route
app.get('/languages/:id', async (req, res, next) => {
    try {
        const languageId = req.params.id;
        const backendUrl = process.env.REACT_APP_API_BASE_URL || process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

        // Fetch language data from backend
        const response = await fetch(`${backendUrl}/languages/${languageId}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch language: ${response.status}`);
        }

        const languageData = await response.json();

        const currentUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

        // Generate SEO meta tags
        const title = `Cours de ${languageData.name} | Formation Linguistique | Yasmine for Working Abroad`;
        const description = languageData.description ?
            languageData.description.substring(0, 160).replace(/\n/g, ' ') :
            `Apprenez le ${languageData.name} avec nos experts certifiés. Formation linguistique professionnelle pour travailler à l'étranger. Niveaux ${languageData.levels || 'débutant à avancé'}.`;

        // Ensure description is at least 50 characters
        const minDescLength = 50;
        let finalDescription = description;
        if (finalDescription.length < minDescLength) {
            finalDescription = `${finalDescription} Découvrez nos programmes complets pour maîtriser cette langue et booster votre carrière internationale.`;
        }

        const keywords = `cours ${languageData.name}, formation linguistique, apprendre ${languageData.name}, ${languageData.name} professionnel, travailler étranger, Yasmine formation`;

        const metaTags = {
            title: title,
            description: finalDescription,
            keywords: keywords,
            canonical: currentUrl
        };

        const image = languageData.image || languageData.flag || '/logo192.png';
        const socialMeta = generateSocialMeta(title, finalDescription, image, currentUrl);

        const indexPath = path.join(__dirname, 'build', 'index.html');
        let html = fs.readFileSync(indexPath, 'utf8');
        html = injectMetaTags(html, metaTags, socialMeta);

        res.send(html);
    } catch (error) {
        console.error('Error in language details SEO route:', error);
        next(); // Fallback to default handling
    }
});

// Catch-all handler for React routing
app.get('*', (req, res) => {
    const indexPath = path.join(__dirname, 'build', 'index.html');
    
    if (!fs.existsSync(indexPath)) {
        return res.status(500).send('Build not found. Run "npm run build" first.');
    }

    // Always inject default SEO tags
    let html = fs.readFileSync(indexPath, 'utf8');
    const metaTags = getDefaultMetaTags();
    const currentUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    metaTags.canonical = currentUrl;
    const socialMeta = generateSocialMeta(metaTags.title, metaTags.description, '', currentUrl);
    html = injectMetaTags(html, metaTags, socialMeta);
    res.send(html);
});

app.listen(port, () => {
    console.log(`🚀 Server running ! on http://localhost:${port}`);
    console.log(`📱 SEO meta tags injection active for all requests`);
});
