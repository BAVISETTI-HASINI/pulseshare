import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ChartWrapperComponent } from '../../shared/components/chart-wrapper/chart-wrapper.component';

interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
  time: string;
}

@Component({
  selector: 'app-ai-features',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, ChartWrapperComponent],
  templateUrl: './ai-features.component.html',
  styleUrls: ['./ai-features.component.scss']
})
export class AiFeaturesComponent implements OnInit {
  activeSection: 'eligibility' | 'chatbot' | 'shortage' = 'eligibility';

  // AI Eligibility Checker Quiz
  quizStep = 1;
  ageCheck = 'yes';
  weightCheck = 'yes';
  recentDonation = 'no';
  pregnancyCheck = 'no';
  tattooCheck = 'no';
  medCheck = 'no';
  eligibilityResult = '';

  // AI Chatbot Helper
  chatInput = '';
  chatHistory: ChatMessage[] = [
    { sender: 'ai', text: 'Hello! I am your AI Health Assistant. Ask me any questions about blood donation requirements, diet, prep, or recovery!', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
  ];
  isAiTyping = false;

  // Shortage Predictor data
  predictorLabels: string[] = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'];
  predictorDatasets = [
    { data: [90, 80, 55, 30, 25, 45, 80], label: 'O- Inventory Level (Predicted %)', borderColor: '#E53935', backgroundColor: 'rgba(229, 57, 53, 0.05)', fill: true, tension: 0.4 },
    { data: [95, 90, 75, 55, 52, 68, 90], label: 'O+ Inventory Level (Predicted %)', borderColor: '#1E88E5', backgroundColor: 'rgba(30, 136, 229, 0.05)', fill: true, tension: 0.4 }
  ];
  shortageOptions = {
    plugins: {
      legend: { display: true }
    }
  };

  ngOnInit() {}

  switchSection(sect: 'eligibility' | 'chatbot' | 'shortage') {
    this.activeSection = sect;
  }

  // Quiz steps handlers
  nextQuizStep() {
    this.quizStep++;
  }

  prevQuizStep() {
    if (this.quizStep > 1) this.quizStep--;
  }

  submitQuiz() {
    if (
      this.ageCheck === 'yes' &&
      this.weightCheck === 'yes' &&
      this.recentDonation === 'no' &&
      this.pregnancyCheck === 'no' &&
      this.tattooCheck === 'no' &&
      this.medCheck === 'no'
    ) {
      this.eligibilityResult = 'eligible';
    } else if (this.recentDonation === 'yes' || this.tattooCheck === 'yes') {
      this.eligibilityResult = 'deferred';
    } else {
      this.eligibilityResult = 'ineligible';
    }
  }

  resetQuiz() {
    this.quizStep = 1;
    this.ageCheck = 'yes';
    this.weightCheck = 'yes';
    this.recentDonation = 'no';
    this.pregnancyCheck = 'no';
    this.tattooCheck = 'no';
    this.medCheck = 'no';
    this.eligibilityResult = '';
  }

  // Chatbot NLP simulation
  sendChat() {
    if (!this.chatInput.trim()) return;

    const userText = this.chatInput;
    this.chatHistory.push({
      sender: 'user',
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    this.chatInput = '';

    this.isAiTyping = true;

    // Simulate AI response delay
    setTimeout(() => {
      let reply = '';
      const query = userText.toLowerCase();

      if (query.includes('tattoo') || query.includes('piercing')) {
        reply = 'If you recently had a tattoo or body piercing, you are deferred from donating for 3 months to prevent transmission risks, unless it was performed in a state-regulated shop using single-use needles.';
      } else if (query.includes('diet') || query.includes('eat') || query.includes('prep')) {
        reply = 'Before donating: Drink an extra 16 oz of water, eat a healthy, low-fat meal rich in iron (spinach, red meat, fish), and get a good night of sleep. Avoid alcohol 24 hours prior.';
      } else if (query.includes('pain') || query.includes('hurt')) {
        reply = 'Donating blood is relatively painless. You will feel a quick pinch when the needle is inserted (like a quick vaccine), but it subsides. Our trained nurses ensure maximum comfort!';
      } else if (query.includes('age') || query.includes('weight')) {
        reply = 'To donate whole blood, you must be at least 18 years old (16-17 with parental consent in some regions) and weigh at least 50 kg (110 lbs).';
      } else if (query.includes('thank') || query.includes('great')) {
        reply = 'You are very welcome! Donating blood saves up to 3 lives per unit. Let me know if you need anything else!';
      } else {
        reply = 'I am here to help you verify donation prep guidelines. You can ask me about tattoos, age limits, weight criteria, pain, dietary tips, or how long whole donations take (typically 10 mins!).';
      }

      this.chatHistory.push({
        sender: 'ai',
        text: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      this.isAiTyping = false;
      this.scrollChatBottom();
    }, 1000);
  }

  private scrollChatBottom() {
    setTimeout(() => {
      const container = document.querySelector('.chat-body-container');
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }, 50);
  }
}
