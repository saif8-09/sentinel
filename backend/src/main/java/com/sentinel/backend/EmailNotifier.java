package com.sentinel.backend;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
public class EmailNotifier implements Notifier {
    private final ObjectProvider<JavaMailSender> mail;
    private final String to;
    private final String from;

    public EmailNotifier(ObjectProvider<JavaMailSender> mail,
                         @Value("${sentinel.mail.to:}") String to,
                         @Value("${spring.mail.username:}") String from) {
        this.mail = mail;
        this.to = to;
        this.from = from;
    }

    public void send(String title, String body) {
        JavaMailSender sender = mail.getIfAvailable();
        if (sender == null || to.isBlank() || from.isBlank()) return;
        SimpleMailMessage m = new SimpleMailMessage();
        m.setFrom(from);
        m.setTo(to);
        m.setSubject("[Sentinel] " + title);
        m.setText(body);
        sender.send(m);
    }
}
